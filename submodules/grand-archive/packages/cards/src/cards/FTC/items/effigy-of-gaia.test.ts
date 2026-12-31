import { hurricaneSweep } from "../../DOA/attacks/hurricane-sweep.ts";
import { invigoratedSlash } from "../../P26/attacks/invigorated-slash.ts";
import { removeAllies } from "../../../testing/entry-condition-response.ts";
import {
  passEffectsStack,
  advanceToMain,
  declareResolvedAttack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { lavasoulTiger } from "../../AMB/allies/lavasoul-tiger.ts";
import { overchargedDroid } from "../../PRD/allies/overcharged-droid.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { effigyOfGaia } from "./effigy-of-gaia.ts";
import { it, expect } from "vitest";

/** @covers akb1k0zi5h-a1 */
for (const ally of [giantTortoise, lavasoulTiger, overchargedDroid])
  for (const matching of [true, false])
    it(`tracks the presence of a friendly Animal or Beast, ${ally.slug}, class=${matching}`, () => {
      const remove = removeAllies("controller", "banish-object");
      const { game, p, stat } = cardScenario(effigyOfGaia, {
        matching,
        zones: { field: [effigyOfGaia, ally], hand: [remove] },
        opponent: { field: [giantTortoise] },
      });
      const hero = p.zone("field")[0]!;
      expect(stat(hero, "level")).toBe(matching && ally !== overchargedDroid ? 1 : 0);
      p.activate(remove);
      passEffectsStack(game);
      expect(stat(hero, "level")).toBe(0);
    });

/** @covers akb1k0zi5h-a2 */
for (const branch of ["Cleave", "ordinary", "friendly"])
  it(`grants life on an opposing Cleave activation only, ${branch}`, () => {
    const cleave = branch !== "ordinary",
      card = cleave ? hurricaneSweep : invigoratedSlash;
    const { game, p, q, stat, pay } = cardScenario(effigyOfGaia, {
      matching: false,
      reserve: 5,
      zones: { hand: [card], field: branch === "friendly" ? [effigyOfGaia] : [] },
      opponent: {
        field: [
          ...(branch === "friendly" ? [] : [effigyOfGaia]),
          giantTortoise,
          lavasoulTiger,
          overchargedDroid,
        ],
        "main-deck": copies(5),
      },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    const life = () =>
      [giantTortoise, lavasoulTiger, overchargedDroid].map((c) => stat(q.card(c), "life"));
    expect(life()).toEqual([6, 5, 3]);
    p.activate(card, { attackAttackerId: hero.objectId, reservePayment: pay(cleave ? 5 : 2) });
    passEffectsStack(game);
    expect(life()).toEqual(branch === "Cleave" ? [8, 7, 3] : [6, 5, 3]);
    if (cleave)
      p.executeLegal(
        ({ command: c }) =>
          c.move === "answer-decision" &&
          typeof c.answer === "object" &&
          c.answer !== null &&
          "cleavePlayerId" in c.answer &&
          c.answer.cleavePlayerId === q.id,
        "cleave the opposing units",
      );
    else declareResolvedAttack(game, hero.objectId, foe.objectId, "attack the opposing champion");
    game.resolveCombatWithoutRetaliation();
    advanceToMain(game, q.id);
    expect(life()).toEqual([6, 5, 3]);
  });
