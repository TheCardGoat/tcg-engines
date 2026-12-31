import {
  advanceToMain,
  passEffectsStack,
  declareResolvedAttack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { recklessSlash } from "../../DEMO22/attacks/reckless-slash.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { cutthroatOperative } from "./cutthroat-operative.ts";
import { it, expect } from "vitest";

/** @covers s714OWbqi2-a1 */
for (const matching of [true, false])
  it(`triggers on friendly attack activations only below two counters, class=${matching}`, () => {
    const { game, p, q, object, pay, stat } = cardScenario(cutthroatOperative, {
      matching,
      reserve: 6,
      zones: {
        field: [cutthroatOperative, giantTortoise],
        hand: copies(3, recklessSlash),
        "main-deck": copies(6),
      },
      opponent: { field: [cutthroatOperative], "main-deck": copies(6) },
    });
    const source = p.card(cutthroatOperative),
      enemy = q.card(cutthroatOperative),
      hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    p.declareAttack(p.card(giantTortoise), foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(source).counters.buff ?? 0).toBe(0);
    for (const [i, card] of p.cards(recklessSlash).entries()) {
      if (i > 0) advanceToMain(game, p.id, game.state.turn.number);
      p.activate(card, { attackAttackerId: hero.objectId, reservePayment: pay(2) });
      expect(game.state.stack.map((item) => item.kind)).toEqual(
        matching && i < 2 ? ["card-activation", "triggered-ability"] : ["card-activation"],
      );
      passEffectsStack(game);
      const buffs = matching ? Math.min(i + 1, 2) : 0;
      expect(object(source).counters.buff ?? 0).toBe(buffs);
      expect(stat(source, "power")).toBe(1 + buffs);
      expect(object(card).counters.buff ?? 0).toBe(0);
      expect(object(enemy).counters.buff ?? 0).toBe(0);
      declareResolvedAttack(game, hero.objectId, foe.objectId, "resolve Reckless Slash");
      game.resolveCombatWithoutRetaliation();
    }
  });
