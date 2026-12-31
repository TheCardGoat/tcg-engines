import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  definition,
  keyword,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const zilean = "unl-086-219",
  display = "rad-127-167",
  burst = "ogn-094-298",
  unit = "ogn-219-298",
  recruit = "ogn-271-298",
  heimer = "rad-132-167",
  mech = "token:mech",
  mirror = "unl-200-219",
  reflection = "unl-t06",
  retreat = "ogn-104-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(16);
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
function cast(
  g: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const card = g.id(player, id, "hand");
  fund(g, id, player);
  g.asPlayer(player).play(card, { targets });
  g.settle({ triggerOrder: "listed" });
  return card;
}
function choose(g: RiftboundTestEngine, source?: string, player: PlayerId = "p1") {
  expect(g.state.prompt).toMatchObject({
    type: "cards",
    reason: "tokenReplacement",
    player,
    min: 0,
    max: 1,
  });
  const action = { type: "chooseCards" as const, cards: source ? [source] : [] };
  expect([...suggestedActions(g.state, player)]).toContainEqual(action);
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), player, action).ok).toBe(true);
  g.act(player, action);
  g.settle({ triggerOrder: "listed" });
}
function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  g.settle({ triggerOrder: "listed" });
}
function basic(hand: string[] = [display]) {
  return setup({ hand, board: [{ cardId: zilean, location: "battlefield:0" }] });
}
describe("Zilean, Time Mage", () => {
  it("adds one exhausted copy to a two-token instruction, then stops for the rest of the turn", () => {
    const g = basic([display, display]),
      source = g.id("p1", zilean, "board");
    cast(g, display);
    choose(g, source);
    expect(g.ids("p1", recruit, "board")).toHaveLength(3);
    expect(g.card(source).usedAbilities).toHaveLength(1);
    for (const id of g.ids("p1", recruit, "board"))
      expect(g.card(id)).toMatchObject({ ready: false, location: "p1:base" });
    cast(g, display);
    expect(g.ids("p1", recruit, "board")).toHaveLength(5);
    expect(g.state.prompt).toBeUndefined();
  });
  it("declining the first token preserves the opportunity for the second", () => {
    const g = basic(),
      source = g.id("p1", zilean, "board");
    cast(g, display);
    choose(g);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
    expect(g.card(source).usedAbilities ?? []).toEqual([]);
    choose(g, source);
    expect(g.ids("p1", recruit, "board")).toHaveLength(3);
  });
  it.each(["p1:base", "battlefield:0"] as const)(
    "preserves ready entry and the chosen %s location for both tokens",
    (location) => {
      const g = basic([burst]),
        source = g.id("p1", zilean, "board");
      cast(g, burst);
      g.playerOne.chooseLocation(location);
      choose(g, source);
      const ids = g.ids("p1", "ogn-274-298", "board");
      expect(ids).toHaveLength(2);
      for (const id of ids) expect(g.card(id)).toMatchObject({ location, ready: true });
    },
  );
  it.each(["base", "enemy"] as const)("does not apply while the source is in %s", (mode) => {
    const g = setup(
      { hand: [display], board: mode === "base" ? [{ cardId: zilean }] : [] },
      { board: mode === "enemy" ? [{ cardId: zilean, location: "battlefield:1" }] : [] },
    );
    cast(g, display);
    expect(g.ids("p1", recruit, "board")).toHaveLength(2);
    expect(g.state.prompt).toBeUndefined();
  });
  it("does not duplicate gear tokens or normal units", () => {
    const g = basic(["rad-100-167", unit]);
    cast(g, "rad-100-167");
    expect(g.ids("p1", "unl-t05", "board")).toHaveLength(1);
    cast(g, unit);
    expect(g.ids("p1", unit, "board")).toHaveLength(1);
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(g.id("p1", zilean, "board")).usedAbilities ?? []).toEqual([]);
  });
  it("refreshes on the next player's turn, including an opponent-turn token spell", () => {
    const g = setup(
        { hand: [display, burst], board: [{ cardId: zilean, location: "battlefield:0" }] },
        { board: [{ cardId: unit }] },
      ),
      source = g.id("p1", zilean, "board");
    cast(g, display);
    choose(g, source);
    end(g);
    expect(g.card(source).usedAbilities).toEqual([]);
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:1");
    g.pass();
    cast(g, burst);
    g.playerOne.chooseLocation("p1:base");
    choose(g, source);
    expect(g.card(source).usedAbilities).toHaveLength(1);
  });
  it("gives separate uses to separate Zileans without recursive reuse", () => {
    const g = setup({
        hand: [burst],
        board: [
          { cardId: zilean, location: "battlefield:0" },
          { cardId: zilean, location: "battlefield:0" },
        ],
      }),
      sources = g.ids("p1", zilean, "board");
    cast(g, burst);
    g.playerOne.chooseLocation("p1:base");
    choose(g, sources[0]);
    choose(g, sources[1]);
    expect(g.ids("p1", "ogn-274-298", "board")).toHaveLength(3);
    expect(g.state.prompt).toBeUndefined();
    for (const id of sources) expect(g.card(id).usedAbilities).toHaveLength(1);
  });
  it("can first replace with a Mech and then copy the already-replaced token", () => {
    const g = setup({
        hand: [burst],
        board: [
          { cardId: zilean, location: "battlefield:0" },
          { cardId: heimer, location: "battlefield:0" },
        ],
      }),
      source = g.id("p1", zilean, "board"),
      h = g.id("p1", heimer, "board");
    cast(g, burst);
    g.playerOne.chooseLocation("p1:base");
    choose(g, h);
    choose(g, source);
    expect(g.ids("p1", mech, "board")).toHaveLength(2);
    expect(g.state.prompt).toBeUndefined();
  });
  it("can copy first and replace only one child with a Mech", () => {
    const g = setup({
        hand: [burst],
        board: [
          { cardId: zilean, location: "battlefield:0" },
          { cardId: heimer, location: "battlefield:0" },
        ],
      }),
      source = g.id("p1", zilean, "board"),
      h = g.id("p1", heimer, "board");
    cast(g, burst);
    g.playerOne.chooseLocation("p1:base");
    choose(g, source);
    choose(g, h);
    choose(g);
    expect(g.ids("p1", mech, "board")).toHaveLength(1);
    expect(g.ids("p1", "ogn-274-298", "board")).toHaveLength(1);
  });
  it("copies both ready Reflections through the later reflexive instructions without producing more tokens", () => {
    const g = basic([mirror]),
      source = g.id("p1", zilean, "board");
    cast(g, mirror, [[source]]);
    choose(g, source);
    const ids = g.ids("p1", reflection, "board");
    expect(ids).toHaveLength(2);
    for (const id of ids) {
      const c = g.card(id);
      expect(c.ready).toBe(true);
      expect(definition(c).name).toBe("Zilean, Time Mage");
      expect(keyword(g.state, c, "temporary")).toBe(1);
    }
    expect(g.state.prompt).toBeUndefined();
  });
  it("allows another use after returning and replaying the source in the same turn", () => {
    const g = basic([display, display, retreat, "rad-010-167"]),
      source = g.id("p1", zilean, "board");
    cast(g, display);
    choose(g, source);
    cast(g, retreat, [[source]]);
    cast(g, zilean);
    expect(g.card(source).usedAbilities).toEqual([]);
    cast(g, "rad-010-167", [[source]]);
    g.playerOne.move([source], "battlefield:0");
    g.pass();
    g.pass();
    g.settle({ triggerOrder: "listed" });
    cast(g, display);
    choose(g, source);
    expect(g.ids("p1", recruit, "board")).toHaveLength(6);
  });
  it("validates the replacement choice without changing the interrupted play", () => {
    const g = basic(),
      source = g.id("p1", zilean, "board");
    cast(g, display);
    const before = g.state;
    g.playerTwo.expectFailure({ type: "chooseCards", cards: [source] });
    g.playerOne.expectFailure({ type: "chooseCards", cards: [source, source] });
    g.playerOne.expectFailure({ type: "chooseCards", cards: [source], order: [source] });
    expect(g.state).toEqual(before);
    choose(g, source);
    expect(g.state.suspendedAction).toBeUndefined();
    expect(g.playerOne.state.played).toBe(1);
  });
  it("inherits Deceiver's ready, copy, and Temporary instructions on both token plays", () => {
    const deceiver = "unl-199-219",
      g = setup({ legend: deceiver, hand: [unit], board: [{ cardId: zilean }] }),
      source = g.id("p1", zilean, "board");
    g.playerOne.move([source], "battlefield:0");
    g.pass();
    g.pass();
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt?.type).toBe("targets");
    g.playerOne.chooseTargets([], { costs: [[g.id("p1", unit, "hand")]], payCost: true });
    g.settle({ triggerOrder: "listed" });
    choose(g, source);
    expect(g.ids("p1", reflection, "board")).toHaveLength(2);
    g.playerOne.chooseTargets([[source]]);
    g.settle({ triggerOrder: "listed" });
    for (const id of g.ids("p1", reflection, "board")) {
      const c = g.card(id);
      expect(c).toMatchObject({ ready: true, location: "battlefield:0" });
      expect(definition(c).name).toBe("Zilean, Time Mage");
      expect(keyword(g.state, c, "temporary")).toBe(1);
    }
    expect(g.state.prompt).toBeUndefined();
  });
  it("queues every added token for its own optional Accelerate finalization", () => {
    const g = setup({
        hand: [display],
        board: [{ cardId: zilean, location: "battlefield:0" }, { cardId: "sfd-029-221" }],
      }),
      source = g.id("p1", zilean, "board");
    cast(g, display);
    choose(g, source);
    expect(g.state.pendingPlays).toHaveLength(3);
    for (let i = 0; i < 3; i++) {
      const p = g.state.prompt;
      if (p?.type !== "finalizePlay") throw new Error("Expected token finalization");
      if (i === 0) {
        g.playerOne.energy(1);
        g.playerOne.power(runes.fury, 1);
      }
      g.playerOne.play(p.pending.card, { accelerate: i === 0 });
      g.settle({ triggerOrder: "listed" });
    }
    const ids = g.ids("p1", recruit, "board");
    expect(ids).toHaveLength(3);
    expect(ids.map((id) => g.state.cards[id].ready).sort((a, b) => Number(a) - Number(b))).toEqual([
      false,
      false,
      true,
    ]);
    expect(g.state.pendingPlays ?? []).toHaveLength(0);
    expect(g.state.suspendedAction).toBeUndefined();
  });
  it("does not replace after the source leaves in response to a token spell", () => {
    const g = basic([display, retreat]),
      source = g.id("p1", zilean, "board");
    fund(g, display);
    g.playerOne.play(g.id("p1", display, "hand"));
    cast(g, retreat, [[source]]);
    expect(g.card(source).zone).toBe("hand");
    expect(g.ids("p1", recruit, "board")).toHaveLength(2);
    expect(g.state.prompt).toBeUndefined();
  });
  it("uses the controller of a borrowed Zilean", () => {
    const g = setup({
        hand: [display],
        board: [{ cardId: zilean, owner: "p2", location: "battlefield:0" }],
      }),
      source = g.id("p1", zilean, "board");
    cast(g, display);
    choose(g, source);
    expect(g.ids("p1", recruit, "board")).toHaveLength(3);
    expect(g.ids("p2", recruit, "board")).toHaveLength(0);
  });
  it("gives copied Zilean rules their own later uses and exposes real source-card choices", () => {
    const g = basic([mirror, burst]),
      source = g.id("p1", zilean, "board");
    cast(g, mirror, [[source]]);
    choose(g, source);
    const copies = g.ids("p1", reflection, "board");
    g.playerOne.move(copies, "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    cast(g, burst);
    g.playerOne.chooseLocation("p1:base");
    expect(g.state.prompt).toMatchObject({ options: copies });
    choose(g, copies[0]);
    choose(g, copies[1]);
    expect(g.ids("p1", "ogn-274-298", "board")).toHaveLength(3);
    for (const id of copies) expect(g.card(id).usedAbilities).toHaveLength(1);
    expect(g.card(source).usedAbilities).toHaveLength(1);
  });
});
