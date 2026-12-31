import { describe } from "vitest";
import { shatteredHope } from "./shattered-hope.ts";

import { proveChampionActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
/** @covers XOevViFTB3-a1 */
describe("shatteredHope — named champion discount", () => {
  proveChampionActivationDiscount({ card: shatteredHope, discount: 1, lineageName: "Merlin" });
});

import { expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/testing";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { obelithEscort } from "./obelith-escort.ts";
import { memoriteObelith } from "../../PTM/tokens/memorite-obelith.ts";
import { distilledWater } from "../../RDO/items/distilled-water.ts";
import { engulf } from "../../RDO/actions/engulf.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { proveGlimpsePlay } from "../../../testing/glimpse-play.ts";

function hopeFixture(opposingTurn = false) {
  const champion = createClassBonusTestChampion(shatteredHope, false, "activation-discount");
  return GrandArchiveTestEngine.startFixture({
    firstPlayer: opposingTurn ? "playerTwo" : "playerOne",
    definitions: [memoriteObelith],
    playerOne: {
      champion,
      zones: {
        hand: [
          shatteredHope,
          shatteredHope,
          obelithEscort,
          distilledWater,
          ...Array.from({ length: 12 }, () => woodlandSquirrels),
        ],
        field: [giantTortoise],
        "main-deck": [grayWolf, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
      },
    },
    playerTwo: {
      champion,
      zones: {
        hand: [engulf, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
        field: [giantTortoise],
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    },
  });
}
function payment(game: GrandArchiveTestEngine, playerId: string, n: number) {
  return game
    .player(playerId)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, n)
    .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
}
function activateHope(game: GrandArchiveTestEngine) {
  const p = game.player("player-one");
  p.activate(p.cards(shatteredHope, { zone: "hand" })[0]!, {
    reservePayment: payment(game, p.id, 3),
  });
  passEffectsStack(game);
}
function finishGlimpse(game: GrandArchiveTestEngine, bottom = false) {
  const decision = game.state.decision;
  if (decision?.kind !== "resolve-glimpse")
    throw new Error(`Expected Glimpse, found ${decision?.kind}`);
  answerDecision(game, "resolve-glimpse", {
    kind: "reorder",
    top: bottom ? [] : decision.cardIds,
    bottom: bottom ? decision.cardIds : [],
  });
  passEffectsStack(game);
}

/** Glimpse 1–2: the choice completes before the subsequent draw.
 * @covers XOevViFTB3-a2
 */
describe("Shattered Hope — private Glimpse then draw", () => {
  proveGlimpsePlay({
    card: shatteredHope,
    cost: { kind: "reserve", amount: 3 },
    count: 1,
    draw: "hand",
  });
  for (const bottom of [false, true]) {
    it(`keeps the choice private and restores the remaining resolution, bottom=${bottom}`, () => {
      const game = hopeFixture();
      const p = game.player("player-one"),
        q = game.player("player-two");
      const deck = p.zone("main-deck");
      activateHope(game);
      expect(p.zone("main-deck")).toEqual(deck);
      expect(p.cards(grayWolf, { zone: "hand" })).toHaveLength(0);
      expect(game.view(p.id).decision).toMatchObject({
        kind: "resolve-glimpse",
        cardIds: [deck[0]!.objectId],
      });
      expect(game.view(q.id).decision).toBeNull();
      expect(JSON.stringify(game.view(q.id))).not.toContain(JSON.stringify(deck[0]!.objectId));
      const restored = GrandArchiveTestEngine.fromState(
        game.program,
        restoreGrandArchiveMatchSnapshot(
          game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
        ),
      );
      for (const branch of [game, restored]) {
        const current = branch.state;
        const decision = branch.state.decision!;
        expect(() =>
          branch.player(q.id).execute({
            move: "answer-decision",
            decisionId: decision.id,
            stateVersion: decision.stateVersion,
            answer: { kind: "reorder", top: [deck[0]!.objectId], bottom: [] },
          }),
        ).toThrow();
        expect(branch.state).toEqual(current);
        finishGlimpse(branch, bottom);
        const reordered = bottom ? [...deck.slice(1), deck[0]!] : deck;
        expect(branch.player(p.id).zone("main-deck")).toEqual(reordered.slice(1));
        expect(branch.player(p.id).zone("hand")).toContainEqual(reordered[0]);
        const entrant = branch.player(p.id).cards(woodlandSquirrels, { zone: "hand" })[0]!;
        branch.player(p.id).activate(entrant);
        passEffectsStack(branch);
        expect(branch.state.objects[entrant.objectId]!.counters["named:sheen"]).toBe(1);
      }
      expect(restored.state).toEqual(game.state);
    });
  }
});

/** Printed duration and unrestricted "allies"; replacement effects General Rules 2–3.
 * @covers XOevViFTB3-a3
 */
describe("Shattered Hope — additional sheen on entering allies", () => {
  for (const opposingTurn of [false, true]) {
    it(`applies to the active player's new allies only and expires at cleanup, opposing turn=${opposingTurn}`, () => {
      const game = hopeFixture(opposingTurn);
      const p = game.player("player-one"),
        q = game.player("player-two");
      if (opposingTurn) q.pass();
      activateHope(game);
      finishGlimpse(game);
      for (const player of [p, q])
        expect(
          game.state.objects[player.card(giantTortoise).objectId]!.counters["named:sheen"] ?? 0,
        ).toBe(0);
      const active = opposingTurn ? q : p;
      const entrant = active.cards(woodlandSquirrels, { zone: "hand" })[0]!;
      active.activate(entrant);
      passEffectsStack(game);
      expect(game.state.objects[entrant.objectId]!.counters["named:sheen"]).toBe(1);
      const turn = game.state.turn.number;
      advanceToMain(game, active.id, turn);
      const later = active.cards(woodlandSquirrels, { zone: "hand" })[0]!;
      active.activate(later);
      passEffectsStack(game);
      expect(game.state.objects[later.objectId]!.counters["named:sheen"] ?? 0).toBe(0);
      expect(game.state.objects[entrant.objectId]!.counters["named:sheen"]).toBe(1);
    });
  }
  for (const [copies, first] of [
    [1, 0],
    [2, 0],
    [2, 1],
  ] as const) {
    it(`adds to printed token counters with ${copies} resolved copies, order=${first}; non-allies remain unaffected`, () => {
      const game = hopeFixture();
      const p = game.player("player-one");
      for (let n = 0; n < copies; n++) {
        activateHope(game);
        finishGlimpse(game);
      }
      p.activate(obelithEscort, { reservePayment: payment(game, p.id, 3) });
      passEffectsStack(game);
      if (copies === 2) {
        const decision = game.state.decision;
        if (decision?.kind !== "choose-replacement")
          throw new Error("Expected replacement ordering");
        expect(decision.mode).toBe("order");
        expect(decision.playerId).toBe(p.id);
        expect(decision.candidateIds).toHaveLength(2);
        answerDecision(game, "choose-replacement", decision.candidateIds[first]);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      const token = p.card(memoriteObelith, { zone: "field" });
      expect(game.state.objects[token.objectId]!.counters["named:sheen"]).toBe(copies + 1);
      p.activate(distilledWater);
      passEffectsStack(game);
      expect(p.cards(distilledWater, { zone: "field" })).toHaveLength(1);
      expect(
        game.state.objects[p.card(distilledWater).objectId]!.counters["named:sheen"] ?? 0,
      ).toBe(0);
    });
  }
  it("negating the activation prevents both the Glimpse/draw and the later entry bonus", () => {
    const game = hopeFixture();
    const p = game.player("player-one"),
      q = game.player("player-two");
    const deck = p.zone("main-deck");
    p.activate(p.cards(shatteredHope, { zone: "hand" })[0]!, {
      reservePayment: payment(game, p.id, 3),
    });
    const target = game.state.stack.at(-1)!;
    p.pass();
    q.activate(engulf, {
      reservePayment: payment(game, q.id, 6),
      targets: { "target-stack-item": [target.id] },
    });
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(p.zone("main-deck")).toEqual(deck);
    const entrant = p.cards(woodlandSquirrels, { zone: "hand" })[0]!;
    p.activate(entrant);
    passEffectsStack(game);
    expect(game.state.objects[entrant.objectId]!.counters["named:sheen"] ?? 0).toBe(0);
  });
});
