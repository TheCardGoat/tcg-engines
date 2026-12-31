import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireworksDisplay } from "./fireworks-display.ts";
import { it, expect } from "vitest";

/** @covers sx6q3p6i0i-a1 */
for (const own of [true, false])
  for (const later of [true, false])
    it(`damages only one player's units and replaces their deaths this turn, own=${own}, later=${later}`, () => {
      const sweep = removeAllies(own ? "controller" : "opponent"),
        otherSweep = removeAllies(own ? "opponent" : "controller");
      const { p, q, game, activateFor, object } = cardScenario(fireworksDisplay, {
        reserve: 4,
        zones: {
          field: [woodlandSquirrels, giantTortoise, trainingSword],
          hand: [fireworksDisplay, sweep, otherSweep],
          "main-deck": copies(6),
        },
        opponent: {
          field: [woodlandSquirrels, giantTortoise, trainingSword],
          "main-deck": copies(6),
        },
      });
      const target = own ? p : q,
        other = own ? q : p,
        weak = target.card(woodlandSquirrels, { zone: "field" }),
        survivor = target.card(giantTortoise);
      activateFor(fireworksDisplay, 3, { targets: { "target-player": [target.id] } });
      passEffectsStack(game);
      expect(object(weak).zone).toBe("banishment");
      for (const ref of [target.zone("field")[0]!, survivor])
        expect(game.markedDamage(ref.objectId)).toBe(1);
      expect(object(target.card(trainingSword)).counters.durability).toBe(2);
      for (const ref of other.zone("field")) expect(game.markedDamage(ref.objectId)).toBe(0);
      p.activate(otherSweep);
      passEffectsStack(game);
      expect(object(other.card(giantTortoise)).zone).toBe("graveyard");
      if (later) advanceToMain(game, p.id, game.state.turn.number);
      p.activate(sweep);
      passEffectsStack(game);
      expect(object(survivor).zone).toBe(later ? "graveyard" : "banishment");
    });
