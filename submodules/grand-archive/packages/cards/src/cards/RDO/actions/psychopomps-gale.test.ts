import { currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { psychopompsGale } from "./psychopomps-gale.ts";
import { it, expect } from "vitest";

/** @covers LHFUG6stdS-a2 */
for (const own of [true, false])
  for (const size of [0, 1, 7])
    it(`banishes the selected graveyard only, own=${own}, size=${size}`, () => {
      const { p, q, game, object, pay } = cardScenario(psychopompsGale, {
        reserve: 2,
        zones: { hand: [psychopompsGale], graveyard: copies(own ? size : 3, blitzMage) },
        opponent: { graveyard: copies(own ? 3 : size, giantTortoise) },
      });
      const target = own ? p : q,
        other = own ? q : p,
        selected = target.zone("graveyard"),
        remaining = other.zone("graveyard");
      expect(() =>
        p.activate(psychopompsGale, {
          reservePayment: pay(2),
          targets: { "target-player": [p.id, q.id] },
        }),
      ).toThrow();
      p.activate(psychopompsGale, {
        reservePayment: pay(2),
        targets: { "target-player": [target.id] },
      });
      passEffectsStack(game);
      expect(currentDecision(game)).toBeFalsy();
      for (const r of selected) expect(object(r).zone).toBe("banishment");
      for (const r of remaining) expect(object(r).zone).toBe("graveyard");
      expect(object(p.card(psychopompsGale)).zone).toBe("graveyard");
    });
