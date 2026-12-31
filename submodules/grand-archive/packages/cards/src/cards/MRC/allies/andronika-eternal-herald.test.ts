import { playImbueEntry } from "../../../testing/imbued-entry.ts";
import { answerDecision, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { trainedBirdroid } from "../../PRD/allies/trained-birdroid.ts";
import { engineeredSlime } from "./engineered-slime.ts";
import { whirlwindThreads } from "../../HVN/actions/whirlwind-threads.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { andronikaEternalHerald } from "./andronika-eternal-herald.ts";

/** @covers vw2ifz1nr5-a1 */
describe("Andronika, Eternal Herald — Imbue keyword", () => {
  proveImbueKeyword({
    card: andronikaEternalHerald,
    cost: { kind: "reserve", amount: 3 },
    threshold: 3,
    requirement: "source-elements",
  });
});

/** @covers vw2ifz1nr5-a2 */
/** @covers vw2ifz1nr5-a3 */
for (const matching of [true, false])
  for (const amount of [0, 1, 2])
    for (const wind of [2, 3])
      it(`keeps Imbue separate from Class Bonus and buffs up to two friendly Automatons, wind=${wind}, class=${matching}, count=${amount}`, () => {
        const { game, p, q, stat, object, source, imbued } = playImbueEntry(
          andronikaEternalHerald,
          whirlwindThreads,
          3,
          wind,
          true,
          {
            matching,
            zones: { field: [engineeredSlime, trainedBirdroid, blitzMage] },
            opponent: { field: [engineeredSlime] },
          },
        );
        const own = p.card(engineeredSlime),
          other = p.card(trainedBirdroid),
          foe = q.zone("field")[0]!;
        expect(imbued).toBe(wind === 3);
        if (matching) {
          const choose = (ids: string[]) => answerDecision(game, "resolve-effect-choice", ids);
          for (const ids of [
            [p.card(blitzMage).objectId],
            [q.card(engineeredSlime).objectId],
            [source.objectId, own.objectId, other.objectId],
            [own.objectId, own.objectId],
          ])
            expect(() => choose(ids)).toThrow();
          choose([own.objectId, source.objectId].slice(0, amount));
          passEffectsStack(game);
        }
        const n = 1 + Number(imbued) + Number(matching && amount === 2);
        expect(stat(source, "power")).toBe(n);
        expect(stat(source, "life")).toBe(n);
        expect(object(own).counters.buff ?? 0).toBe(Number(matching && amount > 0));
        expect(object(other).counters.buff ?? 0).toBe(0);
        p.declareAttack(source, foe);
        game.resolveCombatWithoutRetaliation();
        expect(object(foe).damage).toBe(n);
        advanceToPhase(game, p.id, "end");
        passEffectsStack(game);
        expect(object(source).states.has("rested")).toBe(!imbued);
      });
