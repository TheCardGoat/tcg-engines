import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { lostPromises } from "../../PTM/actions/lost-promises.ts";
import { dissonantFractal } from "./dissonant-fractal.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { maidenOfShimmeringAir } from "./maiden-of-shimmering-air.ts";
import { describe, it, expect } from "vitest";
import { maidenOfShroudedFog } from "./maiden-of-shrouded-fog.ts";
import { proveClassSpellshroudObject } from "../../../testing/class-spellshroud-object.ts";

/** @covers wum3f33kay-a1 */
describe("maidenOfShroudedFog Class Bonus Spellshroud", () =>
  proveClassSpellshroudObject(maidenOfShroudedFog));

/** @covers wum3f33kay-a2 */
for (const memory of [true, false])
  it(`buffs exactly one friendly phantasia ally on a memory activation, memory=${memory}`, () => {
    const { game, p, q, pay, object, stat } = cardScenario(maidenOfShroudedFog, {
      name: "Alice",
      reserve: 2,
      firstPlayer: "playerTwo",
      zones: {
        field: [maidenOfShroudedFog, maidenOfShimmeringAir, giantTortoise, dissonantFractal],
        hand: memory ? [] : [lostPromises],
        memory: memory ? [lostPromises] : [],
        graveyard: copies(6),
      },
      opponent: { field: [giantTortoise, maidenOfShimmeringAir] },
    });
    const attacker = q.card(giantTortoise),
      chosen = p.card(maidenOfShimmeringAir);
    q.declareAttack(attacker, p.zone("field")[0]!);
    q.pass();
    p.activate(p.card(lostPromises), {
      targets: { "target-1": [attacker.objectId] },
      ...(memory
        ? { costSelections: [p.zone("graveyard").map((c) => c.objectId)] }
        : { reservePayment: pay(2) }),
    });
    passEffectsStack(game);
    if (memory) {
      announceTrigger(
        game,
        [chosen],
        [[p.card(dissonantFractal)], [p.card(giantTortoise)], [q.card(maidenOfShimmeringAir)], []],
      );
      passEffectsStack(game);
    }
    expect(object(chosen).counters.buff ?? 0).toBe(Number(memory));
    expect(stat(chosen, "power")).toBe(memory ? 2 : 1);
    expect(game.markedDamage(attacker.objectId)).toBe(3);
    expect(game.state.combat).toBeNull();
  });
