import { curseScenario } from "../../../testing/curse-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { exorciseCurses } from "./exorcise-curses.ts";
import { it, expect } from "vitest";

/** @covers u1xhs5jwsl-a1 */
for (const own of [true, false])
  for (const count of [0, 1, 2])
    it(`discards up to two Curses from one chosen champion, friendly=${own}, count=${count}`, () => {
      const { game, p, object, pay, hero, foe, ownCurses, enemyCurses } = curseScenario(
        exorciseCurses,
        { friendly: 3, hostile: 3, reserve: 2, zones: { hand: [exorciseCurses] } },
      );
      const chosen = own ? ownCurses : enemyCurses,
        other = own ? enemyCurses : ownCurses;
      p.activate(exorciseCurses, { reservePayment: pay(2) });
      passEffectsStack(game);
      answerDecision(game, "resolve-effect-choice", [(own ? hero : foe).objectId]);
      const ids = chosen.map((c) => c.objectId);
      for (const invalid of [ids, [ids[0], other[0]!.objectId], [ids[0], ids[0]]]) {
        const before = game.state;
        expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
        expect(game.state).toEqual(before);
      }
      answerDecision(game, "resolve-effect-choice", ids.slice(0, count));
      passEffectsStack(game);
      for (const [index, curse] of chosen.entries())
        expect(object(curse).zone).toBe(index < count ? "graveyard" : "inner-lineage");
      for (const curse of other) expect(object(curse).zone).toBe("inner-lineage");
      expect(p.zone("graveyard").filter((c) => ids.includes(c.objectId))).toHaveLength(count);
    });
