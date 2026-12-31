import { describe, expect, it } from "vitest";

import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { piccardaNightRider } from "./piccarda-night-rider.ts";

/** @covers ooGvrzxTmr-a2 */
describe("Piccarda, Night Rider — printed keywords", () => {
  proveKeywordGroup({
    card: piccardaNightRider,
    classBonus: true,
    keywords: [
      {
        name: "spellshroud",
      },
      {
        name: "stealth",
      },
    ],
  });
});

import { proveDefenderDependentPower } from "../../../testing/defender-dependent-power.ts";
/** @covers ooGvrzxTmr-a3 */
describe("piccardaNightRider defender-dependent power", () => {
  proveDefenderDependentPower(piccardaNightRider, "champion", 4);
});

import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers ooGvrzxTmr-a1 */
describe("Piccarda, Night Rider — static-counter contribution", () => {
  function fixture(handSize = 8, alliesInPlay = 2, staticCounters = 5) {
    const champion = createClassBonusTestChampion(piccardaNightRider, false, "activation-discount");
    const base = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          hand: [piccardaNightRider, ...Array.from({ length: handSize }, () => woodlandSquirrels)],
          field: Array.from({ length: alliesInPlay }, () => woodlandSquirrels),
          graveyard: [woodlandSquirrels],
        },
      },
      playerTwo: { champion, zones: { field: [woodlandSquirrels] } },
    });
    const objects = Object.fromEntries(
      Object.entries(base.state.objects).map(([id, object]) => [
        id,
        {
          ...object,
          counters: {
            ...object.counters,
            static: object.zone === "field" ? staticCounters : 0,
            preparation: object.zone === "field" ? 5 : 0,
          },
        },
      ]),
    );
    const game = GrandArchiveTestEngine.fromState(base.program, { ...base.state, objects });
    const p = game.player("player-one");
    const source = p.card(piccardaNightRider);
    const allies = p.cards(woodlandSquirrels, { zone: "field" });
    const payment = (amount: number) =>
      p
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, amount)
        .map(({ objectId }) => ({ kind: "card" as const, cardId: objectId }));
    const contribution = (ids: readonly (typeof source.objectId)[]) => [
      {
        ruleId: `static:${source.objectId}:ooGvrzxTmr-a1:0`,
        costSelections: [ids],
      },
    ];
    return { game, p, source, allies, payment, contribution, champion };
  }
  it.each([
    { alliesInPlay: 2, staticCounters: 5, maximumDecisionCandidates: 1 },
    { alliesInPlay: 2, staticCounters: 5, maximumDecisionCandidates: 4 },
    { alliesInPlay: 12, staticCounters: 1, maximumDecisionCandidates: 256 },
  ])(
    "offers the four-counter payment with $alliesInPlay allies and a budget of $maximumDecisionCandidates",
    ({ alliesInPlay, staticCounters, maximumDecisionCandidates }) => {
      const { game, p, source, allies, champion } = fixture(3, alliesInPlay, staticCounters);
      const before = structuredClone(game.state);
      const activation = p
        .legalCommands({ maximumDecisionCandidates })
        .find(
          ({ command }) => command.move === "activate-card" && command.cardId === source.objectId,
        );
      expect(game.state).toEqual(before);
      if (!activation) throw new Error("Missing legal four-counter activation");
      const total = () =>
        [...allies, p.card(champion, { zone: "field" })].reduce(
          (n, ref) => n + (game.state.objects[ref.objectId]!.counters.static ?? 0),
          0,
        );
      const original = total();
      p.execute(activation.command);
      expect(p.zone("memory")).toHaveLength(3);
      expect(total()).toBe(original - 4);
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.zone).toBe("field");
    },
  );
  it("does not offer an activation when even four counters leave a shortfall", () => {
    const { game, p, source } = fixture(2, 12, 1);
    const before = structuredClone(game.state);
    expect(
      p
        .legalCommands()
        .some(
          ({ command }) => command.move === "activate-card" && command.cardId === source.objectId,
        ),
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  for (const allocation of [[], [0], [0, 0, 0, 0], [0, 0, 1, 1]]) {
    it(`pays one reserve per static counter across controlled objects (${allocation.join(",") || "declined"})`, () => {
      const { game, p, source, allies, payment, contribution } = fixture();
      const selected = allocation.map((index) => allies[index]!.objectId);
      const amount = 7 - selected.length;
      const declarations = selected.length ? { paymentContributions: contribution(selected) } : {};
      const before = structuredClone(game.state);
      for (const incorrect of [amount - 1, amount + 1]) {
        expect(() =>
          p.activate(source, { ...declarations, reservePayment: payment(incorrect) }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      p.activate(source, { ...declarations, reservePayment: payment(amount) });
      expect(p.zone("memory")).toHaveLength(amount);
      for (const ally of allies) {
        expect(game.state.objects[ally.objectId]!.counters.static).toBe(
          5 - selected.filter((id) => id === ally.objectId).length,
        );
        expect(game.state.objects[ally.objectId]!.counters.preparation).toBe(5);
      }
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.zone).toBe("field");
    });
  }
  it("cannot spend more static counters than exist or substitute preparation counters", () => {
    for (const balance of [0, 1]) {
      const { game, source, allies, payment, contribution } = fixture();
      const id = allies[0]!.objectId;
      const limited = GrandArchiveTestEngine.fromState(game.program, {
        ...game.state,
        objects: {
          ...game.state.objects,
          [id]: {
            ...game.state.objects[id]!,
            counters: { static: balance, preparation: 5 },
          },
        },
      });
      const before = structuredClone(limited.state);
      expect(() =>
        limited.player("player-one").activate(source, {
          paymentContributions: contribution([id, id]),
          reservePayment: payment(5),
        }),
      ).toThrow();
      expect(limited.state).toEqual(before);
    }
  });
  it("rejects more than four counters and opposing or off-field sources atomically", () => {
    const { game, p, source, allies, payment, contribution } = fixture();
    const invalid = [
      Array.from({ length: 5 }, () => allies[0]!.objectId),
      [game.player("player-two").card(woodlandSquirrels).objectId],
      [p.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
      [p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId],
    ];
    const before = structuredClone(game.state);
    for (const ids of invalid) {
      expect(() =>
        p.activate(source, {
          paymentContributions: contribution(ids),
          reservePayment: payment(7 - ids.length),
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
  });
});
