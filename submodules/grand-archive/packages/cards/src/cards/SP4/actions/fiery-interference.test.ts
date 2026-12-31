import { damageScenario } from "../../../testing/damage-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { bandageWound } from "../../MRC/actions/bandage-wound.ts";
import { aeneanWard } from "../../PRD/actions/aenean-ward.ts";
import { fieryInterference } from "./fiery-interference.ts";
import { it, expect } from "vitest";

/** @covers gt2zqtgs42-a1 */
for (const branch of ["champion", "ally", "other", "prevent"])
  it(`forbids only the chosen champion's controller from recovering this turn, ${branch}`, () => {
    const { p, q, game, object, pay } = damageScenario(fieryInterference, 7, {
      reserve: 7,
      zones: {
        hand: [fieryInterference, bandageWound, bandageWound, aeneanWard],
        field: [giantTortoise],
        "main-deck": copies(5),
      },
      opponent: { "main-deck": copies(5) },
    });
    const hero = p.zone("field")[0]!,
      ally = p.card(giantTortoise),
      foe = q.zone("field")[0]!,
      target = branch === "other" ? foe : branch === "ally" ? ally : hero;
    const targets = { "target-1": [target.objectId] };
    if (branch === "prevent") {
      p.activate(aeneanWard, { targets, reservePayment: pay(1) });
      passEffectsStack(game);
    }
    p.activate(fieryInterference, { targets, reservePayment: pay(2) });
    passEffectsStack(game);
    expect(object(hero).damage).toBe(branch === "champion" ? 9 : 7);
    expect(game.markedDamage(ally.objectId)).toBe(branch === "ally" ? 2 : 0);
    expect(object(foe).damage).toBe(branch === "other" ? 2 : 0);
    const heal = () => {
      p.activate(p.cards(bandageWound, { zone: "hand" })[0]!, { reservePayment: pay(2) });
      passEffectsStack(game);
    };
    heal();
    const remains = branch === "champion" ? 9 : branch === "prevent" ? 7 : 3;
    expect(object(hero).damage).toBe(remains);
    advanceToMain(game, p.id, game.state.turn.number);
    heal();
    expect(object(hero).damage).toBe(Math.max(0, remains - 4));
  });
