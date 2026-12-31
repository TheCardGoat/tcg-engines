import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
  keyword,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

describe("Ava Achiever", () => {
  const ava = "ogn-107-298",
    hiddenUnit = "ogn-135-298",
    hiddenSpell = "ogn-057-298";
  function attack(hand = [hiddenUnit, hiddenSpell, "ogn-219-298"], warden = false) {
    const game = new RiftboundTestEngine(
      {
        p1: { hand, board: [...resources(), { cardId: ava }] },
        p2: {
          board: [
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-155-298" },
            ...(warden ? [{ cardId: "ogn-070-298", location: "battlefield:1" as const }] : []),
          ],
        },
      },
      fields,
    );
    game.playerOne.move([game.id("p1", ava)], "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    return game;
  }
  function pay(game: RiftboundTestEngine) {
    game.playerOne.power(runeIds.mind, 1);
    game.playerOne.chooseTargets([]);
  }
  function choose(game: RiftboundTestEngine, cardId: string) {
    const card = game.id("p1", cardId, "hand");
    game.playerOne.chooseCards([card]);
    return card;
  }
  it("pays Mind when finalized, but chooses privately only after opponents can respond", () => {
    const game = attack();
    pay(game);
    expect(game.playerOne.state.power.mind).toBe(0);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(1);
    expect(game.playerOne.state.hand).toHaveLength(3);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      public: false,
      options: [game.id("p1", hiddenUnit), game.id("p1", hiddenSpell)],
      min: 0,
      max: 1,
    });
    expect(projectGame(game.state, "p2").prompt).toEqual({ type: "selectCards", player: "p1" });
    expect(projectGame(game.state).choiceCards).toBeUndefined();
    expect(projectGame(game.state, "p2").players.p1.hand).toBeUndefined();
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseCards", cards: [game.id("p1", "ogn-219-298")] });
    expect(game.state).toEqual(before);
  });
  it("may decline, and rejects wrong-domain payment atomically", () => {
    const game = attack();
    game.playerOne.power(runeIds.calm, 1);
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
    expect(game.state).toEqual(before);
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.chain).toHaveLength(0);
    expect(game.playerOne.state.hand).toHaveLength(3);
  });
  it("may decline the private Hidden-card choice after paying without refunding Mind", () => {
    const game = attack();
    const hand = game.state.players.p1.hand;
    pay(game);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([]);
    expect(game.state.players.p1.hand).toEqual(hand);
    expect(game.state.players.p1.power.mind).toBe(0);
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.some((event) => event.type === "revealed")).toBe(false);
  });
  it("plays a unit exhausted at the enemy-controlled battlefield without its printed cost", () => {
    const game = attack();
    pay(game);
    game.settle({ triggerOrder: "listed" });
    const card = choose(game, hiddenUnit);
    expect(game.state.prompt).toMatchObject({
      type: "finalizePlay",
      pending: {
        card,
        ignoreCost: "base",
        location: "battlefield:0",
      },
    });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({
        type: "play",
        card,
        location: "battlefield:0",
      }),
    );
    const before = game.state;
    game.playerOne.expectFailure({ type: "cancelPlay" });
    game.playerOne.expectFailure({ type: "play", card, location: "p1:base" });
    expect(game.state).toEqual(before);
    game.playerOne.play(card);
    expect(game.card(card)).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
    expect(game.state.showdown?.designated?.attack).toContain(`${card}:${game.card(card).version}`);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("does not grant ordinary hand plays permission to enter an enemy battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [hiddenUnit], board: resources() },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    fund(game, hiddenUnit);
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", hiddenUnit),
      location: "battlefield:0",
    });
    expect(game.state).toEqual(before);
  });
  it("plays a Hidden spell from hand without facedown local-target restrictions or printed cost", () => {
    const game = attack();
    pay(game);
    game.settle({ triggerOrder: "listed" });
    const card = choose(game, hiddenSpell),
      target = game.id("p2", "ogn-155-298");
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card, targets: [[target]] });
    expect(game.state).toEqual(before);
    game.playerOne.power(runeIds.fury, 1); // Deflect remains an additional cost.
    game.playerOne.play(card, { targets: [[target]] });
    expect(game.playerOne.state.power.fury).toBe(0);
    expect(game.playerOne.state.energy).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(keyword(game.state, game.card(target), "shield")).toBe(3);
    expect(game.card(card).zone).toBe("trash");
  });
  it("uses Ava's new location when she moves in response", () => {
    const game = attack([hiddenUnit, "ogs-011-024"]);
    pay(game);
    play(game, "ogs-011-024", [[game.id("p1", ava)]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", ava)).location).toBe("p1:base");
    const card = choose(game, hiddenUnit);
    expect(game.state.prompt).toMatchObject({
      type: "finalizePlay",
      pending: { location: "p1:base" },
    });
    game.playerOne.play(card);
    expect(game.card(card).location).toBe("p1:base");
  });
  it("Ava plays Hidden gear face up at base without allowing it to be hidden instead", () => {
    // Origins FAQ 67–68: only units inherit Ava's location restriction.
    const hourglass = "ogn-077-298";
    const game = attack([hourglass]);
    pay(game);
    game.settle({ triggerOrder: "listed" });
    const card = choose(game, hourglass);
    const before = game.state;
    game.playerOne.expectFailure({ type: "hide", card, location: "battlefield:0" });
    expect(game.state).toEqual(before);
    game.playerOne.play(card);
    expect(game.state.cards[card]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: true,
    });
    expect(game.state.cards[card].fromHidden).toBeUndefined();
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "played", card, location: "p1:base" }),
    );
    expect(game.state.players.p1.energy).toBe(0);
  });
  it.each([hiddenUnit, hiddenSpell])(
    "handles removed Ava when the selected card is %s",
    (cardId) => {
      const game = attack([cardId, "ogn-104-298"]);
      pay(game);
      play(game, "ogn-104-298", [[game.id("p1", ava)]]);
      game.settle({ triggerOrder: "listed" });
      const card = choose(game, cardId);
      if (cardId === hiddenUnit) {
        expect(game.state.prompt).toBeUndefined();
        expect(game.card(card).zone).toBe("hand");
      } else {
        expect(game.state.prompt).toMatchObject({ type: "finalizePlay" });
        game.playerOne.play(card, { targets: [[game.id("p2", "ogn-219-298")]] });
        game.settle({ triggerOrder: "listed" });
        expect(game.card(card).zone).toBe("trash");
      }
    },
  );
  it("respects Warden and restores an unplayable unit to its hand position", () => {
    const game = attack(undefined, true);
    pay(game);
    game.settle({ triggerOrder: "listed" });
    const hand = game.playerOne.state.hand;
    const card = choose(game, hiddenUnit);
    game.playerOne.expectFailure({ type: "play", card });
    game.playerOne.cancelPlay();
    expect(game.playerOne.state.hand).toEqual(hand);
    expect(game.card(card).zone).toBe("hand");
  });
  it("finishes a paid trigger with no eligible cards without making a choice", () => {
    const game = attack(["ogn-219-298"]);
    pay(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.power.mind).toBe(0);
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("serializes both the private choice and the forced pending play deterministically", () => {
    const game = attack();
    pay(game);
    game.settle({ triggerOrder: "listed" });
    const before = game.state,
      card = game.id("p1", hiddenUnit);
    const action = { type: "chooseCards" as const, cards: [card] };
    const result = applyAction(JSON.parse(JSON.stringify(before)), "p1", action);
    game.act("p1", action);
    expect(result).toEqual({ ok: true, state: game.state });
    const pending = game.state;
    const played = applyAction(JSON.parse(JSON.stringify(pending)), "p1", { type: "play", card });
    game.playerOne.play(card);
    expect(played).toEqual({ ok: true, state: game.state });
  });
});
