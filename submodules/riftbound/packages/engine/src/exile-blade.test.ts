import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  activatedAbilities,
  applyAction,
  keyword,
  suggestedActions,
} from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const exile = "rad-149-167",
  blade = "rad-150-167",
  unit = "ogn-219-298",
  alt = "0:cost:0";
const runes = {
  order: "ogn-214-298",
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine, id: string) {
  const c = getGameplayCard(id).cost;
  g.playerOne.energy(c.energy);
  if (c.power) g.playerOne.power(runes[c.domains[0]], c.power);
}
describe("The Exile", () => {
  for (const printing of [exile, "rad-173-167"])
    it.each(["p1:base", "battlefield:0"] as const)(
      printing + " readies unit plays only at controlled battlefields: %s",
      (location) => {
        const g = setup({
          legend: printing,
          hand: [unit],
          board: [{ cardId: unit, location: "battlefield:0" }],
        });
        const target = g.id("p1", unit, "hand");
        fund(g, unit);
        g.playerOne.play(target, { location });
        g.settle({ triggerOrder: "listed" });
        expect(g.card(target).ready).toBe(location === "battlefield:0");
      },
    );
  it.each([
    ["ogn-176-298", false],
    ["sfd-093-221", true],
  ] as const)(
    "does not ready a unit played to an open or enemy battlefield: %s",
    (cardId, enemy) => {
      const g = setup(
        { legend: exile, hand: [cardId] },
        { board: enemy ? [{ cardId: unit, location: "battlefield:0" }] : [] },
      );
      const target = g.id("p1", cardId, "hand");
      fund(g, cardId);
      g.playerOne.play(target, { location: "battlefield:0" });
      g.settle({ triggerOrder: "listed" });
      expect(g.card(target).ready).toBe(false);
    },
  );
  it.each([false, true])(
    "readies a Mech played at its controlled battlefield, including queued token plays: %s",
    (queued) => {
      const smith = "rad-049-167",
        g = setup({
          legend: exile,
          hand: [smith],
          board: [
            { cardId: unit, location: "battlefield:0" },
            ...(queued ? [{ cardId: "sfd-029-221" }] : []),
          ],
        });
      fund(g, smith);
      g.playerOne.play(g.id("p1", smith, "hand"), { location: "battlefield:0" });
      g.settle({ triggerOrder: "listed" });
      if (queued) {
        const prompt = g.state.prompt;
        expect(prompt?.type).toBe("finalizePlay");
        if (prompt?.type !== "finalizePlay") throw new Error("Missing token");
        g.playerOne.play(prompt.pending.card);
        g.settle({ triggerOrder: "listed" });
      }
      expect(g.card(g.id("p1", smith, "board")).ready).toBe(true);
      expect(g.card(g.id("p1", "token:mech", "board"))).toMatchObject({
        ready: true,
        location: "battlefield:0",
      });
    },
  );
  it("does not grant ready entry to an opponent's replayed unit", () => {
    const breach = "ven-066-166",
      g = setup(
        { legend: exile, hand: [breach] },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      );
    const target = g.id("p2", unit, "board");
    fund(g, breach);
    g.playerOne.play(g.id("p1", breach, "hand"), { targets: [[target]] });
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.play(target, { location: "battlefield:0" });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target)).toMatchObject({ ready: false, controller: "p2" });
  });
});
describe("Blade of the Exile", () => {
  it("pays universal Power, attaches after responses, and grants +3 Might and Ganking", () => {
    const g = setup(
      { board: [{ cardId: blade }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const source = g.id("p1", blade, "board"),
      target = g.id("p1", unit, "board");
    g.playerOne.power(runes.order);
    g.playerOne.expectFailure({
      type: "activate",
      card: source,
      ability: 0,
      targets: [[g.id("p2", unit, "board")]],
    });
    const action = { type: "activate" as const, card: source, ability: 0, targets: [[target]] };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    g.act("p1", action);
    expect(g.card(source).attachedTo).toBeUndefined();
    expect(g.playerOne.state.power.order).toBe(0);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source).attachedTo?.id).toBe(target);
    expect(g.might(target)).toBe(7);
    expect(keyword(g.state, g.card(target), "ganking")).toBe(1);
    expect(activatedAbilities(g.state, g.card(source))).toHaveLength(0);
  });
  it.each([false, true])(
    "can exhaust the receiving unit or another friendly unit; other=%s",
    (other) => {
      const g = setup({ board: [{ cardId: blade }, { cardId: unit }, { cardId: unit }] });
      const source = g.id("p1", blade, "board"),
        [target, second] = g.ids("p1", unit, "board"),
        paid = other ? second : target;
      const action = {
        type: "activate" as const,
        card: source,
        ability: alt,
        targets: [[target]],
        costs: [[paid]],
      };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.card(paid).ready).toBe(false);
      expect(g.card(source).attachedTo).toBeUndefined();
      g.settle({ triggerOrder: "listed" });
      expect(g.card(source).attachedTo?.id).toBe(target);
      expect(g.card(target).ready).toBe(other);
      expect(g.might(target)).toBe(7);
    },
  );
  it("cannot pay the exhaust alternative with an enemy, an exhausted unit, or gear", () => {
    const g = setup(
      { board: [{ cardId: blade }, { cardId: unit, ready: false }] },
      { board: [{ cardId: unit }] },
    );
    const source = g.id("p1", blade, "board"),
      target = g.id("p1", unit, "board");
    for (const paid of [target, source, g.id("p2", unit, "board")])
      g.playerOne.expectFailure({
        type: "activate",
        card: source,
        ability: alt,
        targets: [[target]],
        costs: [[paid]],
      });
    expect(g.card(source).attachedTo).toBeUndefined();
  });
  it("fires a unit's exhaustion trigger before attaching", () => {
    const sera = "rad-138-167",
      g = setup({ board: [{ cardId: blade }, { cardId: sera }] });
    const source = g.id("p1", blade, "board"),
      target = g.id("p1", sera, "board");
    g.playerOne.activate(source, alt, { targets: [[target]], costs: [[target]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.ids("p1", "ven-t04", "board")).toHaveLength(1);
    expect(g.card(source).attachedTo?.id).toBe(target);
    expect(g.might(target)).toBe(5);
  });
  it.each([0, alt])(
    "Weaponmaster can choose either payment on attached inactive Equipment: %s",
    (choice) => {
      const master = "sfd-002-221",
        g = setup({ hand: [master], board: [{ cardId: blade }, { cardId: unit }] });
      const source = g.id("p1", blade, "board"),
        old = g.id("p1", unit, "board");
      g.playerOne.power(runes.order);
      g.playerOne.activate(source, 0, { targets: [[old]] });
      g.settle({ triggerOrder: "listed" });
      fund(g, master);
      const receiver = g.id("p1", master, "hand");
      g.playerOne.play(receiver);
      g.settle({ triggerOrder: "listed" });
      g.playerOne.chooseTargets([[source]]);
      g.settle({ triggerOrder: "listed" });
      expect(g.state.prompt).toMatchObject({
        type: "equipPayment",
        options: [
          { ability: 0, cost: { power: 0 } },
          { ability: alt, cost: { power: 0 } },
        ],
      });
      const action = {
        type: "payEquip" as const,
        pay: true as const,
        ability: choice,
        ...(choice === alt ? { costs: [[old]] } : {}),
      };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(source).attachedTo?.id).toBe(receiver);
      expect(g.card(old).ready).toBe(choice !== alt);
      expect(g.might(old)).toBe(4);
      expect(keyword(g.state, g.card(receiver), "ganking")).toBe(1);
    },
  );
});
