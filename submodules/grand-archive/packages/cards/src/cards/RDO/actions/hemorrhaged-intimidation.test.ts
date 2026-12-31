import { damageScenario } from "../../../testing/damage-scenario.ts";
import { advanceToMain, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { collapsingTrap } from "../../MRC/actions/collapsing-trap.ts";
import { describe, it, expect } from "vitest";
import { hemorrhagedIntimidation } from "./hemorrhaged-intimidation.ts";
import { proveRecollectionDraw } from "../../../testing/recollection-draw.ts";

/** @covers PR4OkzJBVr-a1
 * @covers PR4OkzJBVr-a2
 */
describe("hemorrhagedIntimidation draw", () => {
  proveRecollectionDraw(hemorrhagedIntimidation, false);
});

/** @covers PR4OkzJBVr-a3 */
for (const [damage, matching, expire] of [
  [7, true, false],
  [8, true, false],
  [15, true, false],
  [16, true, false],
  [16, false, false],
  [16, true, true],
] as const)
  it(`taxes just the next opposing card this turn, damage=${damage}, class=${matching}, expired=${expire}`, () => {
    const { game, p, q, pay } = damageScenario(hemorrhagedIntimidation, damage, {
      matching,
      reserve: 1,
      zones: { hand: [hemorrhagedIntimidation], "main-deck": copies(6) },
      opponent: { hand: [collapsingTrap, collapsingTrap, ...copies(4)], "main-deck": copies(5) },
    });
    advanceToPhase(game, q.id, "recollection");
    q.pass();
    p.activate(hemorrhagedIntimidation, { reservePayment: pay(1) });
    passEffectsStack(game);
    advanceToMain(game, q.id, expire ? game.state.turn.number : -1);
    const cost = matching && !expire ? Math.floor(damage / 8) : 0;
    const play = (n: number) =>
      q.activate(q.cards(collapsingTrap, { zone: "hand" })[0]!, {
        reservePayment: q
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
    for (const n of [0, 1, 2, 3])
      if (n !== cost) {
        const before = game.state;
        expect(() => play(n)).toThrow();
        expect(game.state).toEqual(before);
      }
    play(cost);
    passEffectsStack(game);
    play(0);
    passEffectsStack(game);
    expect(q.zone("memory")).toHaveLength(cost);
    expect(q.cards(collapsingTrap, { zone: "graveyard" })).toHaveLength(2);
  });
