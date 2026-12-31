import { currentsNegateTrigger } from "../../../testing/currents-card-fixture.ts";
import { damageScenario } from "../../../testing/damage-scenario.ts";
import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import {
  currentDecision,
  advanceToMain,
  passEffectsStack,
  declareResolvedAttack,
} from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { veteranSoldier } from "../../DEMO22/allies/veteran-soldier.ts";
import { recklessSlash } from "../../DEMO22/attacks/reckless-slash.ts";
import { regenerate } from "../../AMB/actions/regenerate.ts";
import { limitlessDefiance } from "./limitless-defiance.ts";
import { it, expect } from "vitest";

/** @covers 9gRhhR0bGR-a1 */
/** @covers 9gRhhR0bGR-a2 */
for (const damage of [0, 1, 2, 4, 8])
  for (const bonus of [true, false])
    it(`banishes one per damage, then lets Jin freely activate only those Warrior actions and attacks, damage=${damage}, bonus=${bonus}`, () => {
      const { p, q, game, object, pay, activateFor } = damageScenario(limitlessDefiance, damage, {
        name: bonus ? "Jin" : "Other",
        reserve: 14,
        zones: {
          field: [trainingSword],
          hand: [limitlessDefiance, regenerate],
          banishment: [regenerate],
          "main-deck": [regenerate, recklessSlash, fireball, veteranSoldier],
        },
        opponent: { "main-deck": copies(5) },
      });
      const deck = p.zone("main-deck"),
        old = p.card(regenerate, { zone: "banishment" }),
        hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!,
        source = p.card(limitlessDefiance);
      activateFor(limitlessDefiance, 12);
      passEffectsStack(game);
      expect(currentDecision(game)).toBeFalsy();
      expect(p.zone("main-deck")).toEqual(deck.slice(damage));
      for (const ref of deck.slice(0, damage)) expect(object(ref).zone).toBe("banishment");
      expect(object(source).zone).toBe("graveyard");
      expect(() => p.activate(old)).toThrow();
      expect(() => p.activate(p.card(regenerate, { zone: "hand" }))).toThrow();
      if (damage >= 4) {
        expect(() => p.activate(deck[2]!, { targets: { "target-1": [foe.objectId] } })).toThrow();
        expect(() => p.activate(deck[3]!)).toThrow();
      }
      if (!bonus && damage > 0) expect(() => p.activate(deck[0]!)).toThrow();
      if (!bonus || damage !== 1) return;
      p.declareAttack(hero, foe, { weaponIds: [p.card(trainingSword).objectId] });
      game.resolveCombatWithoutRetaliation();
      expect(object(hero).states.has("rested")).toBe(true);
      expect(() => p.activate(deck[0]!, { reservePayment: pay(2) })).toThrow();
      p.activate(deck[0]!);
      expect(game.state.stack.map((item) => item.kind)).toEqual([
        "card-activation",
        "triggered-ability",
      ]);
      expect(game.state.stack.at(-1)?.sourceId).toBe(source.objectId);
      expect(object(hero).states.has("rested")).toBe(true);
      resolveEntryTop(game);
      expect(object(hero).states.has("rested")).toBe(false);
      expect(object(deck[1]!).zone).toBe("main-deck");
      resolveEntryTop(game);
      expect(object(deck[1]!).zone).toBe("memory");
    });
for (const mode of ["wake", "expire", "negate"])
  it(`rests the attacker as a cost, then permits a response to Jin’s wake trigger, ${mode}`, () => {
    const { p, q, game, object, activateFor } = damageScenario(limitlessDefiance, 1, {
      name: "Jin",
      reserve: 13,
      zones: { hand: [limitlessDefiance], "main-deck": [recklessSlash, ...copies(5)] },
      opponent: { hand: [currentsNegateTrigger], "main-deck": copies(5) },
    });
    const first = p.zone("main-deck")[0]!,
      hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    activateFor(limitlessDefiance, 12);
    passEffectsStack(game);
    expect(object(first).zone).toBe("banishment");
    const use = () => p.activate(first, { attackAttackerId: hero.objectId });
    if (mode === "expire") {
      advanceToMain(game, p.id, game.state.turn.number);
      expect(use).toThrow();
      return;
    }
    use();
    expect(object(hero).states.has("rested")).toBe(true);
    if (mode === "negate") {
      const trigger = game.state.stack.at(-1)!;
      expect(trigger.kind).toBe("triggered-ability");
      p.pass();
      q.activate(currentsNegateTrigger, { targets: { trigger: [trigger.id] } });
    } else resolveEntryTop(game);
    expect(object(first).zone).toBe("effects-stack");
    expect(object(hero).states.has("rested")).toBe(mode === "negate");
    passEffectsStack(game);
    declareResolvedAttack(game, hero.objectId, foe.objectId, "resolve Reckless Slash");
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(3);
    expect(object(hero).states.has("rested")).toBe(mode === "negate");
  });
