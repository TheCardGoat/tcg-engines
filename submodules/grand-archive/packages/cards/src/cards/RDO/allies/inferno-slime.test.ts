import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { infernoSlime } from "./inferno-slime.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";

/** @covers 2vQVsdHJqI-a1 */
describe("Inferno Slime Pride", () => {
  provePrideAlly({ card: infernoSlime, power: 3, pride: 2 });
});

/** @covers 2vQVsdHJqI-a2 */
for (const branch of ["pay", "decline", "no class", "short"])
  it(`pays two Fire cards from the friendly graveyard before damaging both champions, ${branch}`, () => {
    const kill = removeAllies();
    const { game, p, q, object } = cardScenario(infernoSlime, {
      matching: branch !== "no class",
      zones: {
        field: [infernoSlime],
        hand: [kill],
        graveyard: branch === "short" ? [giantTortoise] : [blitzMage, fireball, giantTortoise],
      },
      opponent: { graveyard: [blitzMage] },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    p.activate(kill);
    passEffectsStack(game);
    expect(object(p.card(infernoSlime)).zone).toBe("graveyard");
    if (branch === "pay" || branch === "decline") {
      answerDecision(game, "resolve-optional-effect", branch === "pay");
      passEffectsStack(game);
    }
    if (branch === "pay") {
      const first = p.card(infernoSlime),
        second = p.card(blitzMage);
      const choose = (cards: (typeof first)[]) =>
        answerDecision(
          game,
          "resolve-effect-choice",
          cards.map((c) => c.objectId),
        );
      for (const bad of [[first], [first, q.card(blitzMage)], [first, p.card(giantTortoise)]])
        expect(() => choose(bad)).toThrow();
      expect(object(foe).damage).toBe(0);
      choose([first, second]);
      passEffectsStack(game);
      expect(object(first).zone).toBe("banishment");
      expect(object(second).zone).toBe("banishment");
    }
    expect(game.state.decision).toBeNull();
    for (const target of [hero, foe]) expect(object(target).damage).toBe(branch === "pay" ? 4 : 0);
  });
