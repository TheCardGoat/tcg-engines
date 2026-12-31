import { transferObjects } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { explosiveFractal } from "../../ALC/phantasias/explosive-fractal.ts";
import { convergentBeam } from "./convergent-beam.ts";
import { it, expect } from "vitest";

/** @covers hPwHRfUpN2-a1 */
for (const mode of ["opposing", "controlled", "borrow", "lose"])
  for (const champion of [true, false])
    it(`checks control of a Fractal at resolution and deals only one instance, ${mode}, champion=${champion}`, () => {
      const change = transferObjects("PHANTASIA", mode === "borrow" ? "controller" : "opponent");
      const { game, p, q, pay } = cardScenario(convergentBeam, {
        reserve: 2,
        zones: {
          field: mode === "controlled" || mode === "lose" ? [explosiveFractal] : [],
          graveyard: [explosiveFractal],
          hand: [convergentBeam, change],
        },
        opponent: { field: [explosiveFractal, giantTortoise] },
      });
      const target = champion ? q.zone("field")[0]! : q.card(giantTortoise),
        spell = p.card(convergentBeam);
      expect(() =>
        p.activate(spell, {
          reservePayment: pay(2),
          targets: { "target-1": [q.card(explosiveFractal).objectId] },
        }),
      ).toThrow();
      p.activate(spell, { reservePayment: pay(2), targets: { "target-1": [target.objectId] } });
      if (mode === "borrow" || mode === "lose") p.activate(change);
      passEffectsStack(game);
      const amount = mode === "borrow" || mode === "controlled" ? 3 : 1;
      expect(game.state.eventHistory.filter((e) => e.type === "damage-marked")).toMatchObject([
        { sourceId: spell.objectId, objectId: target.objectId, amount },
      ]);
      expect(game.markedDamage(target.objectId)).toBe(amount);
    });
