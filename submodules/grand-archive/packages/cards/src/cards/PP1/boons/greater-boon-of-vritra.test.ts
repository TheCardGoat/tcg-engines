import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToPhase } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { lesserBoonOfVritra } from "./lesser-boon-of-vritra.ts";
import { spiritOfWater } from "../../DOA/champions/spirit-of-water.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { describe, it, expect } from "vitest";
import { greaterBoonOfVritra } from "./greater-boon-of-vritra.ts";
import { proveLevelLockedBoon } from "../../../testing/level-locked-boon.ts";

/** @covers jMH26KLgcd-a1 */
describe("Greater Boon of Vritra — Level Locked", () => {
  proveLevelLockedBoon({ card: greaterBoonOfVritra, threshold: 1 });
});

/** @covers jMH26KLgcd-a2 */
for (const fireStarter of [false, true])
  for (const gained of [true, false])
    it(`damages one random opposing champion on its end phase, Fire starter=${fireStarter}, second Fire boon=${gained}`, () => {
      const starter = enableAllTestElements(fireStarter ? spiritOfFire : spiritOfWater);
      const { game, p, q, r, other, hero, object, pay, pass, bestow } = pantheon(
        greaterBoonOfVritra,
        {
          reserve: 5,
          championLine: [starter, enableAllTestElements(lineageTestChampion("Vritra", 1))],
          lesser: lesserBoonOfVritra,
          randomSeed: fireStarter ? 21 : 8,
        },
      );
      if (gained) {
        p.execute({
          move: "bestow-boon",
          cardId: p.card(lesserBoonOfVritra).objectId,
          reservePayment: pay(2),
        });
        pass();
      }
      bestow(3);
      const cursor = game.state.random.cursor;
      advanceToPhase(game, p.id, "end");
      expect(game.state.random.cursor).toBeGreaterThan(cursor);
      const targets = game.state.stack.at(-1)?.targets?.[0]?.targetIds;
      expect(targets).toHaveLength(1);
      expect([q.card(other).objectId, r.card(other).objectId]).toContain(targets![0]);
      pass();
      const expected = 1 + Number(fireStarter) + Number(gained);
      for (const player of [p, q, r]) {
        const champion = player === p ? hero : player.card(other);
        expect(object(player.card(pantheonBarrier)).counters.durability).toBe(
          6 - (targets!.includes(champion.objectId) ? expected : 0),
        );
      }
    });
