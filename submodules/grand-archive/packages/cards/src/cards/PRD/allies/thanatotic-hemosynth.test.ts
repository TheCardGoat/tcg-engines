import { damageScenario } from "../../../testing/damage-scenario.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { aeneanSwellingTides } from "../actions/aenean-swelling-tides.ts";
import { describe, it, expect } from "vitest";
import { thanatoticHemosynth } from "./thanatotic-hemosynth.ts";
import { proveElysianAura } from "../../../testing/elysian-aura.ts";

/** @covers MKiuesDVdW-a1 */
describe("thanatotic-hemosynth — Elysian Aura", () => {
  proveElysianAura(thanatoticHemosynth);
});

/** @covers MKiuesDVdW-a2 */
for (const amount of [9, 10, 11])
  it(`grants Ephemerate to a targeted friendly Aenean Spell at its own cost, damage=${amount}`, () => {
    const { game, p, q, pay, activateFor, object } = damageScenario(thanatoticHemosynth, amount, {
      reserve: 4,
      zones: { hand: [thanatoticHemosynth], graveyard: [aeneanSwellingTides, fireball] },
      opponent: { graveyard: [aeneanSwellingTides] },
    });
    const spell = p.card(aeneanSwellingTides),
      hero = p.zone("field")[0]!,
      options = { activationMethod: "ephemerate" as const };
    activateFor(thanatoticHemosynth, 1);
    passEffectsStack(game);
    if (amount < 10) {
      expect(game.state.decision).toBeNull();
      const before = game.state;
      expect(() => p.activate(spell, { ...options, reservePayment: pay(2) })).toThrow();
      expect(game.state).toEqual(before);
    } else {
      announceTrigger(
        game,
        [spell],
        [[p.card(fireball)], [q.card(aeneanSwellingTides)]],
        "target-aenean-spell",
      );
      passEffectsStack(game);
      activateFor(spell, 2, options);
      expect(object(spell).states.has("ephemeral")).toBe(true);
      passEffectsStack(game);
      expect(object(spell).zone).toBe("banishment");
      expect(object(hero).damage).toBe(amount - 3);
    }
  });
