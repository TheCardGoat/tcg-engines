import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { neosSight } from "../../ALC/actions/neos-sight.ts";
import { creepingTorment } from "../../ALC/phantasias/creeping-torment.ts";
import { curseScenario } from "../../../testing/curse-scenario.ts";
import { passEffectsStack, advanceToMain } from "../../../testing/decisions.ts";
import { reposition } from "../../ALC/actions/reposition.ts";
import { dianaHauntReminiscence } from "./diana-haunt-reminiscence.ts";
import { it, expect } from "vitest";

/** @covers qp2r93Bgpj-a1 */
for (const matching of [true, false])
  for (const friendly of [0, 1, 2])
    for (const distant of [true, false])
      it(`measures Ranged 3 plus three per friendly Curse in combat, class=${matching}, count=${friendly}, distant=${distant}`, () => {
        const { game, p, object, pay, foe } = curseScenario(dianaHauntReminiscence, {
          matching,
          friendly,
          hostile: 1,
          reserve: 1,
          zones: { field: [dianaHauntReminiscence], hand: [reposition] },
        });
        const source = p.card(dianaHauntReminiscence);
        if (distant) {
          p.activate(reposition, {
            targets: { "target-1": [source.objectId] },
            reservePayment: pay(1),
          });
          passEffectsStack(game);
        }
        p.declareAttack(source, foe);
        game.resolveCombatWithoutRetaliation();
        expect(object(foe).damage).toBe(2 + (matching && distant ? 3 + 3 * friendly : 0));
      });

/** @covers qp2r93Bgpj-a2 */
for (const matching of [true, false])
  for (const own of [true, false])
    it(`removes the inherited second-draw trigger only on friendly Curses while present, class=${matching}, own=${own}`, () => {
      const { game, p, q, pay, object } = cardScenario(dianaHauntReminiscence, {
        matching,
        reserve: 3,
        zones: {
          field: [dianaHauntReminiscence],
          hand: [creepingTorment, neosSight, neosSight, neosSight, reclaim],
          "main-deck": copies(6),
        },
        opponent: { hand: [neosSight, neosSight], "main-deck": copies(5) },
      });
      const target = (own ? p : q).zone("field")[0]!,
        owner = own ? p : q;
      p.activate(creepingTorment, { reservePayment: pay(1) });
      passEffectsStack(game);
      announceTrigger(game, [target], [], "target-champion");
      passEffectsStack(game);
      for (const draw of owner.cards(neosSight).slice(0, 2)) {
        if (!own) p.pass();
        owner.activate(draw);
        passEffectsStack(game);
      }
      expect(object(target).damage).toBe(matching && own ? 0 : 2);
      if (!own) return;
      p.activate(reclaim, {
        targets: { "target-1": [p.card(dianaHauntReminiscence).objectId] },
        reservePayment: pay(2),
      });
      passEffectsStack(game);
      advanceToMain(game, p.id, game.state.turn.number);
      p.activate(neosSight);
      passEffectsStack(game);
      expect(object(target).damage).toBe(matching ? 2 : 4);
      expect(object(p.card(creepingTorment)).hostId).toBe(target.objectId);
    });
