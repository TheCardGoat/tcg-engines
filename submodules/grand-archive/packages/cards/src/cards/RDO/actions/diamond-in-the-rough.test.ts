import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { boltOfDiamonds } from "../../SP4/actions/bolt-of-diamonds.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fiveOfSpades } from "../../DTR/allies/five-of-spades.ts";
import { fourOfSpades } from "../../DTR/allies/four-of-spades.ts";
import { threeOfHearts } from "../../SP4/allies/three-of-hearts.ts";
import { twoOfSpades } from "../../DTR/allies/two-of-spades.ts";
import { diamondInTheRough } from "./diamond-in-the-rough.ts";
import { it, expect } from "vitest";

/** @covers hzPvtli28c-a1 */
/** @covers hzPvtli28c-a2 */
for (const matching of [true, false])
  for (const distinct of [0, 1, 2, 3, 4])
    it(`caps the discount at three distinct Suited costs, draws and empowers each Suited Spell, class=${matching}, distinct=${distinct}`, () => {
      const allies = [twoOfSpades, threeOfHearts, fourOfSpades, fiveOfSpades].slice(0, distinct);
      const { game, p, q, object, activateFor, pay } = cardScenario(diamondInTheRough, {
        matching,
        reserve: 16,
        zones: {
          field: [...allies, ...allies, giantTortoise],
          hand: [diamondInTheRough, ...copies(3, boltOfDiamonds), sparkAlight],
          "main-deck": copies(4),
        },
        opponent: { field: [fiveOfSpades], "main-deck": copies(3) },
      });
      const draw = p.zone("main-deck")[0]!,
        foe = q.zone("field")[0]!,
        targets = { "target-1": [foe.objectId] };
      activateFor(diamondInTheRough, 4 - (matching ? Math.min(3, distinct) : 0));
      passEffectsStack(game);
      expect(object(draw).zone).toBe("hand");
      const empower = () => game.state.players[p.id]!.states.empower ?? 0;
      expect(empower()).toBe(1);
      p.activate(sparkAlight, { targets, reservePayment: pay(2) });
      passEffectsStack(game);
      expect(empower()).toBe(0);
      for (let i = 0; i < 3; i++) {
        if (i === 2) advanceToMain(game, p.id, game.state.turn.number);
        p.activate(p.cards(boltOfDiamonds, { zone: "hand" })[0]!, {
          targets,
          reservePayment: pay(2),
        });
        passEffectsStack(game);
        expect(empower()).toBe(i === 2 ? 0 : 1);
      }
    });
