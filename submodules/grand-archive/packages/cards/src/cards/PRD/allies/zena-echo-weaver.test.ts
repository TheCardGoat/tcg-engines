import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { zenaEchoWeaver } from "./zena-echo-weaver.ts";
import { empoweringHarmony } from "../../DOA/actions/empowering-harmony.ts";
import { beltedTune } from "../actions/belted-tune.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { lorraineWanderingWarrior } from "../../DEMO22/champions/lorraine-wandering-warrior.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";

/** @covers vxzsjRxMIn-a1 */
describe("ZENA, Echo Weaver — Harmony and Melody contribution", () => {
  function fixture() {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion: spiritOfFire,
        zones: {
          hand: [
            zenaEchoWeaver,
            empoweringHarmony,
            ...Array.from({ length: 5 }, () => woodlandSquirrels),
          ],
          graveyard: [
            empoweringHarmony,
            empoweringHarmony,
            beltedTune,
            beltedTune,
            woodlandSquirrels,
          ],
        },
      },
      playerTwo: { champion: spiritOfFire, zones: { graveyard: [empoweringHarmony] } },
    });
    const p = game.player("player-one"),
      source = p.card(zenaEchoWeaver);
    const harmony = p.cards(empoweringHarmony, { zone: "graveyard" }).map((card) => card.objectId);
    const melody = p.cards(beltedTune).map((card) => card.objectId);
    const contribution = (ids: typeof harmony) => [
      { ruleId: `static:${source.objectId}:vxzsjRxMIn-a1:0`, costSelections: [ids] },
    ];
    const pay = (amount: number) =>
      p
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, amount)
        .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
    return { game, p, source, harmony, melody, contribution, pay };
  }
  it.each(["none", "harmony", "melody", "mixed", "two-harmonies", "two-melodies"])(
    "pays exactly two reserve per banished card (%s)",
    (kind) => {
      const { game, p, source, harmony, melody, contribution, pay } = fixture();
      const ids =
        kind === "none"
          ? []
          : kind === "harmony"
            ? harmony.slice(0, 1)
            : kind === "melody"
              ? melody.slice(0, 1)
              : kind === "mixed"
                ? [harmony[0]!, melody[0]!]
                : kind === "two-harmonies"
                  ? harmony
                  : melody;
      const amount = 4 - ids.length * 2;
      const payment = ids.length ? { paymentContributions: contribution(ids) } : {};
      const before = structuredClone(game.state);
      for (const incorrect of [amount - 1, amount + 1].filter((n) => n >= 0)) {
        expect(() => p.activate(source, { ...payment, reservePayment: pay(incorrect) })).toThrow();
        expect(game.state).toEqual(before);
      }
      p.activate(source, { ...payment, reservePayment: pay(amount) });
      expect(p.zone("memory")).toHaveLength(amount);
      for (const id of ids) expect(game.state.objects[id]!.zone).toBe("banishment");
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.zone).toBe("field");
    },
  );
  it("rejects duplicates, more than two, wrong subtypes, wrong zones and opposing graveyards atomically", () => {
    const { game, p, source, harmony, melody, contribution, pay } = fixture();
    const before = structuredClone(game.state);
    for (const ids of [
      [harmony[0]!, harmony[0]!],
      [...harmony, melody[0]!],
      [p.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
      [p.card(empoweringHarmony, { zone: "hand" }).objectId],
      [game.player("player-two").card(empoweringHarmony).objectId],
    ]) {
      expect(() =>
        p.activate(source, {
          paymentContributions: contribution(ids),
          reservePayment: pay(Math.max(0, 4 - 2 * ids.length)),
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
  });
});

/** @covers vxzsjRxMIn-a2 */
describe("ZENA, Echo Weaver — level-gated Vigor", () => {
  it.each([false, true])(
    "wakes at its controller's end phase only at level one or higher (%s)",
    (levelOne) => {
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion: spiritOfFire,
          ...(levelOne ? { lineage: [lorraineWanderingWarrior] } : {}),
          zones: { field: [zenaEchoWeaver], "main-deck": [woodlandSquirrels] },
        },
        playerTwo: { champion: spiritOfFire, zones: { "main-deck": [woodlandSquirrels] } },
      });
      const p = game.player("player-one"),
        q = game.player("player-two"),
        ally = p.card(zenaEchoWeaver);
      p.declareAttack(ally, q.card(spiritOfFire));
      game.resolveCombatWithoutRetaliation();
      expect(game.state.objects[ally.objectId]!.states.has("rested")).toBe(true);
      advanceToMain(game, q.id);
      expect(game.state.objects[ally.objectId]!.states.has("rested")).toBe(!levelOne);
    },
  );
});
