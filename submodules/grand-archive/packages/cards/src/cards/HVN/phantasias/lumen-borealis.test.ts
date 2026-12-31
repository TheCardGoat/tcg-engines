import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { describe, it, expect } from "vitest";
import { lumenBorealis } from "./lumen-borealis.ts";
import { proveClassBonusGroupStats } from "../../../testing/class-bonus-group-stats.ts";

/** @covers 3ejd9yj9rl-a2 */
describe("lumenBorealis — continuous group bonus", () => {
  proveClassBonusGroupStats(lumenBorealis, "animal");
});

/** @covers 3ejd9yj9rl-a1 */
/** @covers 3ejd9yj9rl-a3 */
for (const branch of ["accept", "decline", "enemy", "non-animal", "banish"])
  it(`reveals a memory card on entry and independently for our Animal's death, ${branch}`, () => {
    const kill = removeAllies(
      branch === "enemy" ? "opponent" : "controller",
      branch === "banish" ? "banish-object" : "destroy",
    );
    const { p, q, game, activateFor, object } = cardScenario(lumenBorealis, {
      reserve: 4,
      zones: {
        hand: [lumenBorealis, kill],
        field: [branch === "non-animal" ? blitzMage : giantTortoise],
        memory: [reclaim, blitzMage],
      },
      opponent: { field: [giantTortoise], memory: [blitzMage] },
    });
    const first = p.card(reclaim),
      second = p.card(blitzMage, { zone: "memory" });
    const reveal = (card: typeof first, accept: boolean) => {
      answerDecision(game, "resolve-optional-effect", accept);
      if (accept) {
        for (const bad of [q.card(blitzMage), p.card(lumenBorealis)])
          expect(() => answerDecision(game, "resolve-effect-choice", [bad.objectId])).toThrow();
        answerDecision(game, "resolve-effect-choice", [card.objectId]);
      }
      passEffectsStack(game);
    };
    const shown = () =>
      game.state.eventHistory.flatMap((e) =>
        e.type === "card-revealed" && e.from === "memory" ? [e.objectId] : [],
      );
    activateFor(lumenBorealis, 3);
    passEffectsStack(game);
    reveal(first, branch !== "decline");
    expect(shown()).toEqual(branch === "decline" ? [] : [first.objectId]);
    p.activate(kill);
    passEffectsStack(game);
    if (branch === "accept" || branch === "decline") reveal(second, branch === "accept");
    expect(currentDecision(game)).toBeUndefined();
    expect(shown()).toEqual(
      branch === "accept"
        ? [first.objectId, second.objectId]
        : branch === "decline"
          ? []
          : [first.objectId],
    );
    expect(object(first).zone).toBe("memory");
    expect(object(second).zone).toBe("memory");
  });
