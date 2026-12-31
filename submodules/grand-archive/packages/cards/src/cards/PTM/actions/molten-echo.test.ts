import { cardScenario } from "../../../testing/card-scenario.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { describe, expect, it } from "vitest";
import { moltenEcho } from "./molten-echo.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fracturedMemoriesFixture } from "../../../testing/fractured-memories-fixture.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { proveChampionEphemerate } from "../../../testing/champion-ephemerate.ts";

/** @covers p7FWS3DA4a-a2 */
describe("Molten Echo mastery counter", () => {
  for (const own of [false, true])
    for (const ally of [false, true])
      it(`damages a unit and increments own mastery, own=${own}, ally=${ally}`, () => {
        const { game, p, q, hero, foe, pay } = fracturedMemoriesFixture([moltenEcho]);
        const target = ally ? (own ? p : q).card(giantTortoise) : own ? hero : foe;
        p.activate(moltenEcho, {
          reservePayment: pay(2),
          targets: { "target-1": [target.objectId] },
        });
        passEffectsStack(game);
        expect(game.markedDamage(target.objectId)).toBe(1);
        expect(game.state.players[p.id]!.mastery?.counters["named:sheen"]).toBe(1);
        expect(game.state.players[q.id]!.mastery).toBeUndefined();
      });
});

/** @covers p7FWS3DA4a-a3 */
describe("Molten Echo Ephemerate", () =>
  proveChampionEphemerate(moltenEcho, "Merlin", 2, "damage"));

/** @covers p7FWS3DA4a-a1 */
for (const name of ["Merlin", "Other"])
  for (const n of [0, 1, 2])
    it(`allows Merlin to banish up to two Fire cards for Kindle, name=${name}, n=${n}`, () => {
      const { game, p, q, pay, object } = cardScenario(moltenEcho, {
        name,
        reserve: 2,
        zones: { hand: [moltenEcho], graveyard: [sparkAlight, fireball, giantTortoise] },
        opponent: { graveyard: [fireball] },
      });
      const first = p.card(fireball),
        second = p.card(sparkAlight),
        target = q.zone("field")[0]!;
      const use = (cards: (typeof first)[]) =>
        p.activate(moltenEcho, {
          reservePayment: pay(2 - cards.length),
          targets: { "target-1": [target.objectId] },
          ...(cards.length ? { kindleCardIds: cards.map((c) => c.objectId) } : {}),
        });
      const before = game.state;
      for (const refs of [[first, first], [q.card(fireball)], [p.card(giantTortoise)]])
        expect(() => use(refs)).toThrow();
      const chosen = [first, second].slice(0, n);
      expect(game.state).toEqual(before);
      if (n && name !== "Merlin") {
        expect(() => use(chosen)).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      use(chosen);
      for (const ref of chosen) expect(object(ref).zone).toBe("banishment");
      expect(p.zone("memory")).toHaveLength(2 - n);
      passEffectsStack(game);
      expect(object(target).damage).toBe(1);
    });
