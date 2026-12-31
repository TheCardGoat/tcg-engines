import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { billChimneySweep } from "./bill-chimney-sweep.ts";
import { crossroadsSpecter } from "../../DTR/allies/crossroads-specter.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { aliceTriflesRoyalty } from "../../RDO/champions/alice-trifles-royalty.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";

function fixture(ephemerate = false, bonus = false, other = true) {
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      lineage: bonus ? [aliceTriflesRoyalty] : [],
      zones: {
        field: [woodlandSquirrels, ...(other ? [crossroadsSpecter] : [])],
        hand: [
          ...(ephemerate ? [] : [billChimneySweep]),
          ...Array.from({ length: 6 }, () => woodlandSquirrels),
        ],
        graveyard: ephemerate ? [billChimneySweep] : [],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire, zones: { field: [crossroadsSpecter] } },
  });
  const p = game.player("p1"),
    source = p.card(billChimneySweep).objectId;
  const hand = p.cards(woodlandSquirrels, { zone: "hand" }).map((ref) => ref.objectId);
  return { game, p, source, hand };
}

/** @covers s9ICPMYPNx-a1 */
describe("Bill, Chimney Sweep — non-ephemeral entry sacrifice", () => {
  it.each(["self", "other"] as const)("may sacrifice %s, with a restored choice", (choice) => {
    const { game, p, source, hand } = fixture();
    p.execute({
      move: "activate-card",
      cardId: source,
      reservePayment: hand.slice(0, 3).map((cardId) => ({ kind: "card", cardId })),
    });
    passEffectsStack(game);
    expect(game.state.decision?.kind).toBe("resolve-effect-choice");
    const other = p.card(crossroadsSpecter).objectId;
    const selected = choice === "self" ? source : other;
    const copy = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    for (const current of [game, copy]) {
      const before = structuredClone(current.state);
      for (const ids of [
        [],
        [source, other],
        [current.player("p2").card(crossroadsSpecter).objectId],
        [p.card(woodlandSquirrels, { zone: "field" }).objectId],
        [hand[5]!],
      ]) {
        expect(() => answerDecision(current, "resolve-effect-choice", ids)).toThrow();
        expect(current.state).toEqual(before);
      }
      answerDecision(current, "resolve-effect-choice", [selected]);
      passEffectsStack(current);
      expect(current.state.objects[selected]?.zone).toBe("graveyard");
      expect(current.state.objects[choice === "self" ? other : source]?.zone).toBe("field");
      expect(current.state.decision).toBeNull();
      expect(current.state.stack).toHaveLength(0);
    }
    expect(copy.state).toEqual(game.state);
  });
  it("must sacrifice itself when no other Specter ally exists", () => {
    const { game, p, source, hand } = fixture(false, false, false);
    p.execute({
      move: "activate-card",
      cardId: source,
      reservePayment: hand.slice(0, 3).map((cardId) => ({ kind: "card", cardId })),
    });
    passEffectsStack(game);
    answerDecision(game, "resolve-effect-choice", [source]);
    passEffectsStack(game);
    expect(game.state.objects[source]?.zone).toBe("graveyard");
    expect(game.state.objects[p.card(woodlandSquirrels, { zone: "field" }).objectId]?.zone).toBe(
      "field",
    );
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
  });
});

/** @covers s9ICPMYPNx-a2 */
describe("Bill, Chimney Sweep — Alice-gated Ephemerate", () => {
  it.each([{ order: [0, 1] }, { order: [1, 0] }])(
    "pays the five reserve and discard in order %j, entering ephemeral without sacrificing",
    ({ order }) => {
      const { game, p, source, hand } = fixture(true, true);
      p.execute({
        move: "activate-card",
        cardId: source,
        activationMethod: "ephemerate",
        reservePayment: hand.slice(0, 5).map((cardId) => ({ kind: "card", cardId })),
        costSelections: [[hand[5]!]],
        costPaymentOrders: [{ path: [], order }],
      });
      expect(p.zone("memory")).toHaveLength(5);
      expect(game.state.objects[hand[5]!]?.zone).toBe("graveyard");
      passEffectsStack(game);
      expect(game.state.objects[source]?.zone).toBe("field");
      expect(game.state.objects[source]?.states.has("ephemeral")).toBe(true);
      expect(game.state.objects[p.card(crossroadsSpecter).objectId]?.zone).toBe("field");
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
    },
  );
  it("requires Alice and the graveyard for Ephemerate", () => {
    for (const [graveyard, bonus] of [
      [true, false],
      [false, true],
    ]) {
      const { game, p, source, hand } = fixture(graveyard, bonus);
      const before = structuredClone(game.state);
      p.expectFailure({
        move: "activate-card",
        cardId: source,
        activationMethod: "ephemerate",
        reservePayment: hand.slice(0, 5).map((cardId) => ({ kind: "card", cardId })),
        costSelections: [[hand[5]!]],
        costPaymentOrders: [{ path: [], order: [0, 1] }],
      });
      expect(game.state).toEqual(before);
    }
  });
  it("rejects underpayment, a missing discard, and reusing a reserve card as discard", () => {
    const { game, p, source, hand } = fixture(true, true),
      before = structuredClone(game.state);
    for (const [reserve, discard] of [
      [hand.slice(0, 4), [hand[5]!]],
      [hand.slice(0, 5), []],
      [hand.slice(0, 5), [hand[0]!]],
    ]) {
      p.expectFailure({
        move: "activate-card",
        cardId: source,
        activationMethod: "ephemerate",
        reservePayment: reserve!.map((cardId) => ({ kind: "card", cardId })),
        costSelections: [discard!],
        costPaymentOrders: [{ path: [], order: [0, 1] }],
      });
      expect(game.state).toEqual(before);
    }
  });
});
