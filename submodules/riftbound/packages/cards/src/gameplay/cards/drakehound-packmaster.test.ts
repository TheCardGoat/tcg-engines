import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
const pack = "rad-018-167",
  unit = "ogn-219-298",
  gear = "ogn-077-298",
  spell = "rad-010-167",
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
function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
function fund(g: RiftboundTestEngine, id: string) {
  const c = getGameplayCard(id).cost;
  g.energy("p1", c.energy);
  if (c.power) g.power("p1", runes[c.domains[0] ?? "fury"], c.power);
}
function cast(g: RiftboundTestEngine, id: string, targets: string[][] = []) {
  const card = g.id("p1", id, "hand");
  fund(g, id);
  g.playerOne.play(card, { targets });
  settle(g);
  return card;
}
function pending(g: RiftboundTestEngine) {
  const p = g.state.prompt;
  if (p?.type !== "finalizePlay") throw new Error(`Expected pending stolen play, got ${p?.type}`);
  expect(p.player).toBe("p1");
  expect(p.pending.ignoreCost).toBe("base");
  return p.pending.card;
}
function basic(top = unit) {
  return setup(
    { hand: [pack], board: [{ cardId: unit, ready: false }] },
    { deck: [top, "ogn-088-298", unit], hand: [gear] },
  );
}
describe("Drakehound Packmaster", () => {
  it.each([unit, gear, spell])(
    "reveals and banishes the opponent's top %s before playing it under your control for free",
    (top) => {
      const g = basic(top),
        original = g.id("p2", top, "deck"),
        deck = g.state.players.p2.deck,
        hand = g.state.players.p2.hand,
        source = cast(g, pack);
      expect(g.state.cards[source]).toMatchObject({
        zone: "board",
        ready: false,
        location: "p1:base",
      });
      expect(pending(g)).toBe(original);
      expect(g.state.cards[original]).toMatchObject({
        zone: "chain",
        owner: "p2",
        controller: "p1",
      });
      expect(g.state.players.p2.deck).toEqual(deck.slice(1));
      expect(g.state.players.p2.hand).toEqual(hand);
      const events = g.state.events,
        banish = events.findIndex((e) => e.type === "banished" && e.card === original),
        queued = events.findIndex((e) => e.type === "playPending" && e.card === original);
      expect(events.some((e) => e.type === "revealed" && e.card === original)).toBe(true);
      expect(banish).toBeGreaterThan(-1);
      expect(queued).toBeGreaterThan(banish);
      expect(projectGame(g.state, "p1").players.p2.hand).toBeUndefined();
      const target = g.id("p1", unit, "board"),
        action = {
          type: "play" as const,
          card: original,
          ...(top === spell ? { targets: [[target]] } : {}),
        };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      const before = g.state;
      g.playerOne.expectFailure({ type: "cancelPlay" });
      expect(g.state).toEqual(before);
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      if (top === spell) {
        expect(g.state.cards[target].ready).toBe(true);
        expect(g.state.cards[original]).toMatchObject({
          zone: "trash",
          owner: "p2",
          controller: "p2",
        });
      } else
        expect(g.state.cards[original]).toMatchObject({
          zone: "board",
          owner: "p2",
          controller: "p1",
          ready: top === gear,
          location: "p1:base",
        });
      expect(g.state.players.p1.energy).toBe(0);
      expect(g.state.players.p1.power.fury ?? 0).toBe(0);
      expect(g.state.players.p2.deck).toEqual(deck.slice(1));
    },
  );
  it("does not burn out, recycle trash, or queue a play when the opponent's deck is empty", () => {
    const g = setup({ hand: [pack] }, { deck: [], trash: [unit] });
    cast(g, pack);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.pendingPlays ?? []).toHaveLength(0);
    expect(g.state.players.p2.deck).toEqual([]);
    expect(g.ids("p2", unit, "trash")).toHaveLength(1);
    expect(g.state.events.some((e) => e.type === "burnout")).toBe(false);
    expect(g.state.players.p1.points).toBe(0);
  });
  it("keeps the finalized play trigger when Packmaster returns in response", () => {
    const g = setup({ hand: [pack, retreat] }, { deck: [unit, gear, unit] });
    fund(g, pack);
    const source = g.id("p1", pack, "hand");
    g.playerOne.play(source);
    cast(g, retreat, [[source]]);
    expect(g.state.cards[source].zone).toBe("hand");
    const stolen = pending(g);
    g.playerOne.play(stolen);
    settle(g);
    expect(g.state.cards[stolen]).toMatchObject({ zone: "board", controller: "p1", owner: "p2" });
  });
  it("still requires mandatory non-resource additional costs", () => {
    const patron = "ogn-208-298",
      g = basic(patron),
      source = cast(g, pack),
      stolen = pending(g),
      before = g.state;
    g.playerOne.expectFailure({ type: "play", card: stolen });
    expect(g.state).toEqual(before);
    g.playerOne.play(stolen, { costs: [[source]] });
    settle(g);
    expect(g.state.cards[source].zone).toBe("trash");
    expect(g.state.cards[stolen]).toMatchObject({ zone: "board", controller: "p1", owner: "p2" });
  });
  it("can cancel an unpayable stolen unit and leave it banished", () => {
    const quartermaster = "sfd-044-221",
      g = basic(quartermaster);
    cast(g, pack);
    const stolen = pending(g);
    g.playerOne.expectFailure({ type: "play", card: stolen });
    g.playerOne.cancelPlay();
    settle(g);
    expect(g.state.cards[stolen]).toMatchObject({
      zone: "banished",
      owner: "p2",
      controller: "p2",
    });
    expect(g.state.pendingPlays ?? []).toHaveLength(0);
  });
  it("still pays Deflect for a free stolen spell choosing an enemy", () => {
    const bird = "unl-t02",
      g = setup(
        { hand: [pack] },
        { deck: [spell, unit, unit], board: [{ cardId: bird, ready: false }] },
      );
    cast(g, pack);
    const stolen = pending(g),
      target = g.id("p2", bird, "board"),
      action = { type: "play" as const, card: stolen, targets: [[target]] };
    const before = g.state;
    g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    g.power("p1", runes.chaos, 1);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[target].ready).toBe(true);
    expect(g.state.cards[stolen].zone).toBe("trash");
    expect(g.state.players.p1.power.chaos ?? 0).toBe(0);
  });
  it("replaces a stolen Baron's entry while preserving ownership and no base cost", () => {
    const baron = "unl-147-219",
      g = basic(baron);
    cast(g, pack);
    const stolen = pending(g);
    g.playerOne.play(stolen);
    settle(g);
    expect(g.state.cards[stolen]).toMatchObject({
      owner: "p2",
      controller: "p1",
      location: "battlefield:2",
    });
    expect(g.state.battlefields[2].cardId).toBe("unl-t01");
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("does not allow the opponent to finalize the stolen play", () => {
    const g = basic();
    cast(g, pack);
    const stolen = pending(g),
      before = g.state;
    g.playerTwo.expectFailure({ type: "play", card: stolen });
    expect(g.state).toEqual(before);
  });
  it("does not give the opponent's Void Hatchling a reveal replacement", () => {
    const g = setup(
      { hand: [pack] },
      { deck: [unit, gear, unit], board: [{ cardId: "sfd-018-221" }] },
    );
    cast(g, pack);
    const stolen = pending(g);
    expect(g.state.cards[stolen].cardId).toBe(unit);
  });
  it("lets the controller's Void Hatchling look and recycle before revealing the opponent's new top", () => {
    const nocturne = "ogn-194-298",
      g = setup(
        { hand: [pack], board: [{ cardId: "sfd-018-221" }] },
        { deck: [nocturne, unit, gear] },
      ),
      top = g.id("p2", nocturne, "deck");
    cast(g, pack);
    expect(g.state.prompt).toMatchObject({
      type: "cards",
      reason: "predict",
      player: "p1",
      options: [top],
    });
    expect(projectGame(g.state, "p2").choiceCards).toBeUndefined();
    const action = { type: "chooseCards" as const, cards: [top] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    const stolen = pending(g);
    expect(g.state.cards[stolen].cardId).toBe(unit);
    expect(g.state.players.p2.deck.map((id) => g.state.cards[id].cardId)).toEqual([gear, nocturne]);
    expect(g.state.events.some((e) => e.type === "revealed" && e.card === top)).toBe(false);
  });
  it("does not let the opponent play Nocturne when Packmaster's controller reveals it", () => {
    const nocturne = "ogn-194-298",
      g = setup({ hand: [pack] }, { deck: [nocturne, unit, gear] });
    cast(g, pack);
    const stolen = pending(g);
    expect(g.state.cards[stolen].cardId).toBe(nocturne);
    g.playerOne.play(stolen);
    settle(g);
    expect(g.state.cards[stolen]).toMatchObject({ controller: "p1", owner: "p2", zone: "board" });
    expect(g.state.players.p1.power.mind ?? 0).toBe(0);
  });
  it("preserves Blind Fury's instruction that the opponent performs its reveal", () => {
    const blind = "ogn-025-298",
      g = setup(
        { hand: [blind] },
        { deck: [unit, gear, unit], board: [{ cardId: "sfd-018-221" }] },
      );
    cast(g, blind);
    expect(g.state.prompt).toMatchObject({ type: "cards", reason: "predict", player: "p2" });
    g.playerTwo.chooseCards([]);
    settle(g);
    expect(g.state.cards[pending(g)].cardId).toBe(unit);
  });
});
