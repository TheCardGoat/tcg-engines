import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const boar = "rad-026-167",
  unit = "ogn-219-298",
  retreat = "ogn-104-298",
  ride = "ogn-173-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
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
function playBoar(g: RiftboundTestEngine, location: Location = "p1:base") {
  const card = g.id("p1", boar, "hand");
  fund(g, boar);
  const action = { type: "play" as const, card, location };
  expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
  g.act("p1", action);
  expect(g.state.prompt).toMatchObject({
    type: "cards",
    reason: "readyEntry",
    player: "p1",
    options: [card],
    min: 0,
    max: 1,
  });
  return card;
}
function choose(g: RiftboundTestEngine, card: string, ready: boolean) {
  const action = { type: "chooseCards" as const, cards: ready ? [card] : [] };
  expect([...suggestedActions(g.state, "p1")]).toContainEqual(action);
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle({ triggerOrder: "listed" });
}
function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  g.settle({ triggerOrder: "listed" });
}
describe("Entrenched Boar", () => {
  it.each([false, true])(
    "offers its replacement during entry and enters ready only if chosen: %s",
    (ready) => {
      const g = setup({ hand: [boar] });
      const card = playBoar(g);
      expect(g.playerOne.state.energy).toBe(0);
      choose(g, card, ready);
      expect(g.card(card)).toMatchObject({ zone: "board", location: "p1:base", ready });
      expect(!!g.card(card).cannotMoveThisTurn).toBe(ready);
      expect(g.playerOne.state.energy).toBe(0);
      expect(g.state.events.filter((e) => e.type === "played" && e.card === card)).toHaveLength(1);
      if (ready) {
        const before = g.state;
        g.playerOne.expectFailure({ type: "move", cards: [card], destination: "battlefield:0" });
        expect(g.state).toEqual(before);
        expect(g.card(card).ready).toBe(true);
      }
    },
  );
  it("rejects wrong-player, wrong-card, duplicate, and ordered entry decisions atomically", () => {
    const g = setup({ hand: [boar], board: [{ cardId: unit }] });
    const card = playBoar(g),
      other = g.id("p1", unit, "board"),
      before = g.state;
    g.playerTwo.expectFailure({ type: "chooseCards", cards: [card] });
    for (const action of [
      { type: "chooseCards" as const, cards: [other] },
      { type: "chooseCards" as const, cards: [card, card] },
      { type: "chooseCards" as const, cards: [card], order: [card] },
    ])
      g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    choose(g, card, true);
    expect(g.card(card).ready).toBe(true);
  });
  it("blocks effect movement before payment without preventing unrelated effects", () => {
    const g = setup({ hand: [boar, ride, retreat] });
    const card = playBoar(g);
    choose(g, card, true);
    fund(g, ride);
    const action = {
        type: "play" as const,
        card: g.id("p1", ride, "hand"),
        targets: [[card]],
        destinations: ["battlefield:0" as const],
      },
      before = g.state;
    g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    fund(g, retreat);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[card]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card)).toMatchObject({ zone: "hand", cannotMoveThisTurn: undefined });
  });
  it("permits effect movement when ready entry was declined", () => {
    const g = setup({ hand: [boar, ride] });
    const card = playBoar(g);
    choose(g, card, false);
    fund(g, ride);
    g.playerOne.play(g.id("p1", ride, "hand"), {
      targets: [[card]],
      destinations: ["battlefield:0"],
    });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card)).toMatchObject({ location: "battlefield:0", ready: true });
  });
  it("expires the movement prohibition at the end of the turn", () => {
    const g = setup({ hand: [boar] });
    const card = playBoar(g);
    choose(g, card, true);
    end(g);
    expect(g.card(card).cannotMoveThisTurn).toBeUndefined();
    end(g);
    g.playerOne.move([card], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card).location).toBe("battlefield:0");
  });
  it("keeps the restriction specific to the incarnation that chose ready entry", () => {
    const g = setup({ hand: [boar, retreat, ride] });
    const card = playBoar(g);
    choose(g, card, true);
    const version = g.card(card).version;
    fund(g, retreat);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[card]] });
    g.settle({ triggerOrder: "listed" });
    playBoar(g);
    choose(g, card, false);
    expect(g.card(card).version).toBeGreaterThan(version);
    fund(g, ride);
    g.playerOne.play(g.id("p1", ride, "hand"), {
      targets: [[card]],
      destinations: ["battlefield:0"],
    });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card).location).toBe("battlefield:0");
  });
  it("can decline its own replacement while entering ready from Riven's independent effect", () => {
    const g = setup({
      legend: "rad-149-167",
      hand: [boar],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const card = playBoar(g, "battlefield:0");
    choose(g, card, false);
    expect(g.card(card).ready).toBe(true);
    expect(g.card(card).cannotMoveThisTurn).toBeUndefined();
    g.playerOne.move([card], "p1:base");
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card).location).toBe("p1:base");
  });
  it("uses the same replacement when replayed through a pending free-cost effect", () => {
    const fallen = "rad-135-167";
    const g = setup({ hand: [fallen], trash: [boar] });
    const card = g.id("p1", boar, "trash");
    fund(g, fallen);
    g.playerOne.play(g.id("p1", fallen, "hand"), { targets: [[card]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt?.type).toBe("finalizePlay");
    g.playerOne.play(card);
    expect(g.state.prompt).toMatchObject({ type: "cards", reason: "readyEntry", options: [card] });
    choose(g, card, true);
    expect(g.card(card)).toMatchObject({
      zone: "board",
      ready: true,
      cannotMoveThisTurn: true,
    });
    expect(g.playerOne.state.energy).toBe(0);
  });
});
describe("Radiance alternate rune printings", () => {
  it.each(Object.entries(runes).map(([domain], i) => ({ domain, id: `rad-r0${i + 1}a` })))(
    "$id supplies Energy and its printed $domain Power",
    ({ domain, id }) => {
      const g = setup({ board: [{ cardId: id }] });
      const card = g.id("p1", id, "board");
      const energy = { type: "rune" as const, card, mode: "energy" as const };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(energy);
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", energy).ok).toBe(true);
      g.act("p1", energy);
      expect(g.playerOne.state.energy).toBe(1);
      expect(g.card(card).ready).toBe(false);
      g.playerOne.expectFailure(energy);
      g.playerOne.rune(card, "power");
      expect(g.card(card).zone).toBe("runeDeck");
      expect(g.playerOne.state.runeDeck.at(-1)).toBe(card);
      expect(g.playerOne.state.power).toEqual({ [domain]: 1 });
      expect(g.playerOne.state.energy).toBe(1);
    },
  );
});
