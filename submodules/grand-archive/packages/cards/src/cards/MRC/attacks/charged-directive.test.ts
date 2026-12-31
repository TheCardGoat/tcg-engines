import {
  answerDecision,
  currentDecision,
  declareResolvedAttack,
} from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { powercell } from "../tokens/powercell.ts";
import { bidingEndroid } from "../../PRD/allies/biding-endroid.ts";
import { describe, it, expect } from "vitest";
import { chargedDirective } from "./charged-directive.ts";
import { proveCommandAttack } from "../../../testing/command-attack.ts";

/** @covers L2smMJ3Ucb-a1 */
describe("Charged Directive — Command", () => {
  proveCommandAttack({ card: chargedDirective, automaton: true });
});

/** @covers L2smMJ3Ucb-a2 */
for (const n of [0, 1])
  it(`summons a rested Powercell before counting them for each opponent's banishment, existing=${n}`, () => {
    const { game, p, q, r, other, object, pay, pass } = pantheon(chargedDirective, {
      reserve: 2,
      definitions: [powercell],
      zones: {
        hand: [chargedDirective],
        graveyard: copies(3),
        field: [bidingEndroid, ...copies(n, powercell)],
      },
      second: { graveyard: copies(3) },
      third: { graveyard: copies(4) },
    });
    const attacker = p.card(bidingEndroid);
    p.activate(chargedDirective, { reservePayment: pay(2), attackAttackerId: attacker.objectId });
    pass();
    declareResolvedAttack(game, attacker.objectId, q.card(other).objectId, "resolve Command");
    pass();
    const cells = p.cards(powercell, { zone: "field" });
    expect(cells).toHaveLength(n + 1);
    expect(cells.filter((c) => object(c).states.has("rested"))).toHaveLength(1);
    for (const actor of [q, r]) {
      expect(currentDecision(game)?.playerId).toBe(actor.id);
      const ids = actor.zone("graveyard").map((c) => c.objectId);
      expect(() => answerDecision(game, "resolve-effect-choice", ids.slice(0, n))).toThrow();
      answerDecision(game, "resolve-effect-choice", ids.slice(0, n + 1));
      pass();
      expect(actor.zone("banishment")).toHaveLength(n + 1);
    }
    expect(p.zone("graveyard")).toHaveLength(3);
    game.resolveCombatWithoutRetaliation();
  });
