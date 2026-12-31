import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const investigator = "unl-163-219",
  unit = "ogn-219-298",
  gravity = "rad-062-167",
  tentacles = "unl-054-219",
  retreat = "ogn-104-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0] ?? "fury"], c.power);
}
function basic(count = 2, sources = 1, withGravity = false) {
  return setup(
    { board: Array.from({ length: count }, () => ({ cardId: unit })) },
    {
      board: [
        ...Array.from({ length: sources }, () => ({
          cardId: investigator,
          location: "battlefield:0" as const,
        })),
        ...(withGravity ? [{ cardId: gravity, location: "battlefield:0" as const }] : []),
      ],
    },
  );
}
function move(g: RiftboundTestEngine) {
  return {
    type: "move" as const,
    cards: g.ids("p1", unit, "board"),
    destination: "battlefield:0" as const,
  };
}
function castTentacles(
  g: RiftboundTestEngine,
  targets: string[],
  destination: "battlefield:0" | "battlefield:1" | "p2:base" = "battlefield:0",
) {
  fund(g, tentacles);
  g.playerOne.play(g.id("p1", tentacles, "hand"), {
    targets: [targets],
    destinations: [destination],
  });
  g.settle({ triggerOrder: "listed" });
}
describe("Mageseeker Investigator", () => {
  it.each([1, 2, 3])(
    "charges exactly one universal Power for each unit after the first in a group of %s",
    (count) => {
      const g = basic(count),
        action = move(g),
        before = g.state;
      if (count > 1) {
        g.playerOne.expectFailure(action);
        expect(g.state).toEqual(before);
        g.playerOne.power(runes.fury, count - 1);
      }
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(action);
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      for (const id of action.cards)
        expect(g.card(id)).toMatchObject({
          location: "battlefield:0",
          ready: false,
          movesThisTurn: 1,
        });
      expect(g.playerOne.state.power.fury ?? 0).toBe(0);
      expect(g.playerOne.state.energy).toBe(0);
    },
  );
  it("stacks independent Investigators and Gravity Field without multiplying the per-group tax", () => {
    const g = basic(3, 2, true),
      action = move(g);
    g.playerOne.energy(1);
    g.playerOne.power(runes.calm, 4);
    const before = g.state;
    g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    g.playerOne.power(runes.order, 1);
    g.act("p1", action);
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.power.calm ?? 0).toBe(0);
    expect(g.playerOne.state.power.order ?? 0).toBe(0);
  });
  it.each(["friendly", "otherField", "base"] as const)(
    "does not charge for %s movement",
    (mode) => {
      const location = mode === "base" ? "p2:base" : "battlefield:0";
      const g = setup(
        {
          board: [
            { cardId: unit },
            { cardId: unit },
            ...(mode === "friendly"
              ? [{ cardId: investigator, location: "battlefield:0" as const }]
              : []),
          ],
        },
        { board: mode === "friendly" ? [] : [{ cardId: investigator, location }] },
      );
      g.act("p1", {
        ...move(g),
        destination: mode === "otherField" ? "battlefield:1" : "battlefield:0",
      });
      expect(g.playerOne.state.energy).toBe(0);
      expect(g.state.prompt?.type).not.toBe("effectPayment");
    },
  );
  it("allows separate one-unit movements without treating them as one group", () => {
    const g = setup(
        { hand: [tentacles, tentacles] },
        {
          board: [
            { cardId: investigator, location: "battlefield:0" },
            { cardId: unit },
            { cardId: unit },
          ],
        },
      ),
      ids = g.ids("p2", unit, "board");
    for (const id of ids) {
      castTentacles(g, [id]);
      expect(g.state.prompt).toBeUndefined();
      expect(g.card(id).location).toBe("battlefield:0");
    }
    expect(g.playerOne.state.power.body ?? 0).toBe(0);
  });
  it.each([false, true])(
    "charges the effect actor even for friendly-to-Investigator units, pay=%s",
    (pay) => {
      const g = setup(
          { hand: [tentacles] },
          {
            board: [
              { cardId: investigator, location: "battlefield:0" },
              { cardId: unit },
              { cardId: unit },
            ],
          },
        ),
        targets = g.ids("p2", unit, "board");
      castTentacles(g, targets);
      expect(g.state.prompt).toMatchObject({
        type: "effectPayment",
        player: "p1",
        cost: { energy: 0, power: 1, domains: [] },
      });
      const before = g.state;
      g.playerOne.expectFailure({ type: "payEffect", pay: true });
      expect(g.state).toEqual(before);
      if (pay) g.playerOne.power(runes.body, 1);
      const action = { type: "payEffect" as const, pay };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      for (const id of targets)
        expect(g.card(id)).toMatchObject({
          location: pay ? "battlefield:0" : "p2:base",
          ready: true,
          movesThisTurn: pay ? 1 : 0,
        });
    },
  );
  it("counts only units permitted to move at resolution", () => {
    const hunker = "rad-034-167",
      g = setup(
        { hand: [tentacles] },
        {
          hand: [hunker],
          board: [
            { cardId: investigator, location: "battlefield:0" },
            { cardId: unit },
            { cardId: unit },
          ],
        },
      ),
      targets = g.ids("p2", unit, "board");
    fund(g, tentacles);
    g.playerOne.play(g.id("p1", tentacles, "hand"), {
      targets: [targets],
      destinations: ["battlefield:0"],
    });
    if (g.state.priority !== "p2") g.pass();
    fund(g, hunker, "p2");
    g.playerTwo.play(g.id("p2", hunker, "hand"), { targets: [[targets[0]]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(targets[0]).location).toBe("p2:base");
    expect(g.card(targets[1]).location).toBe("battlefield:0");
  });
  it("does not tax a group moved to base even when the enemy Investigator is there", () => {
    const g = setup(
        { hand: [tentacles] },
        {
          board: [
            { cardId: investigator },
            { cardId: unit, location: "battlefield:1" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      ),
      targets = g.ids("p2", unit, "board");
    castTentacles(g, targets, "p2:base");
    expect(g.state.prompt).toBeUndefined();
    for (const id of targets) expect(g.card(id).location).toBe("p2:base");
  });
  it("uses the Investigator's controller rather than owner for the tax", () => {
    const g = setup(
        { board: [{ cardId: unit }, { cardId: unit }] },
        { board: [{ cardId: investigator, owner: "p1", location: "battlefield:0" }] },
      ),
      action = move(g);
    g.playerOne.expectFailure(action);
    g.playerOne.power(runes.chaos, 1);
    g.act("p1", action);
    expect(g.playerOne.state.power.chaos ?? 0).toBe(0);
  });
  it("uses current source presence when the movement resolves", () => {
    const g = setup(
        { hand: [tentacles] },
        {
          hand: [retreat],
          board: [
            { cardId: investigator, location: "battlefield:0" },
            { cardId: unit },
            { cardId: unit },
          ],
        },
      ),
      source = g.id("p2", investigator, "board"),
      targets = g.ids("p2", unit, "board");
    fund(g, tentacles);
    g.playerOne.play(g.id("p1", tentacles, "hand"), {
      targets: [targets],
      destinations: ["battlefield:0"],
    });
    if (g.state.priority !== "p2") g.pass();
    fund(g, retreat, "p2");
    g.playerTwo.play(g.id("p2", retreat, "hand"), { targets: [[source]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source).zone).toBe("hand");
    expect(g.state.prompt).toBeUndefined();
    for (const id of targets) expect(g.card(id).location).toBe("battlefield:0");
  });
  it("does not count a target that left before resolution", () => {
    const g = setup(
        { hand: [tentacles] },
        {
          hand: [retreat],
          board: [
            { cardId: investigator, location: "battlefield:0" },
            { cardId: unit },
            { cardId: unit },
          ],
        },
      ),
      targets = g.ids("p2", unit, "board");
    fund(g, tentacles);
    g.playerOne.play(g.id("p1", tentacles, "hand"), {
      targets: [targets],
      destinations: ["battlefield:0"],
    });
    if (g.state.priority !== "p2") g.pass();
    fund(g, retreat, "p2");
    g.playerTwo.play(g.id("p2", retreat, "hand"), { targets: [[targets[0]]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(targets[0]).zone).toBe("hand");
    expect(g.card(targets[1]).location).toBe("battlefield:0");
    expect(g.state.prompt).toBeUndefined();
  });
});
