import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { secondWind } from "../../DOA/actions/second-wind.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { freezingHail } from "./freezing-hail.ts";
import { it, expect } from "vitest";

/** @covers SrBA7h2a1N-a1 */
for (const own of [true, false])
  for (const champion of [true, false])
    for (const earlyWake of champion ? [false] : [true, false])
      it(`skips exactly one natural wake phase and permits other wake effects, own=${own}, wake=${earlyWake}, champion=${champion}`, () => {
        const { game, p, q, pay, object } = cardScenario(freezingHail, {
          firstPlayer: own ? "playerOne" : "playerTwo",
          reserve: 5,
          zones: {
            field: [trainingSword, giantTortoise],
            hand: [freezingHail, secondWind],
            "main-deck": copies(7),
          },
          opponent: { field: [trainingSword, giantTortoise], "main-deck": copies(7) },
        });
        const actor = own ? p : q,
          unit = champion ? actor.zone("field")[0]! : actor.card(giantTortoise),
          foe = (own ? q : p).zone("field")[0]!,
          targets = { "target-1": [unit.objectId] };
        actor.declareAttack(
          unit,
          foe,
          champion ? { weaponIds: [actor.card(trainingSword).objectId] } : {},
        );
        game.resolveCombatWithoutRetaliation();
        if (!own) q.pass();
        p.activate(freezingHail, { reservePayment: pay(2), targets });
        passEffectsStack(game);
        expect(game.markedDamage(unit.objectId)).toBe(2);
        expect(object(unit).states.has("rested")).toBe(true);
        if (earlyWake && !champion) {
          if (!own) q.pass();
          p.activate(secondWind, { targets, reservePayment: pay(3) });
          passEffectsStack(game);
          expect(object(unit).states.has("rested")).toBe(false);
          actor.declareAttack(unit, foe);
          game.resolveCombatWithoutRetaliation();
        }
        advanceToMain(game, actor.id, game.state.turn.number);
        expect(object(unit).states.has("rested")).toBe(true);
        advanceToMain(game, actor.id, game.state.turn.number);
        expect(object(unit).states.has("rested")).toBe(false);
      });
