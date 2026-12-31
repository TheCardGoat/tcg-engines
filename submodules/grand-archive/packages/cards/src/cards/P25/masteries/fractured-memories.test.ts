import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { burnishedObelith } from "../../PTM/allies/burnished-obelith.ts";
import { sheenScenario } from "../../../testing/fractured-memories-fixture.ts";
import {
  answerDecision,
  passEffectsStack,
  currentDecision,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { seepIntoTheMind } from "../actions/seep-into-the-mind.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { it, expect } from "vitest";

/** @covers UAJGQFbXjs-a1 */
for (const lethal of [true, false])
  for (const marked of [false, true])
    it(`credits sheen from a killed ally to the mastery, lethal=${lethal}, marked=${marked}`, () => {
      const { game, p, q, hero, object, pay, count } = sheenScenario(0, {
        zones: { field: [trainingSword], hand: [seepIntoTheMind] },
        opponent: { field: [blitzMage, giantTortoise] },
      });
      const target = q.card(lethal ? blitzMage : giantTortoise);
      if (marked) {
        p.activate(seepIntoTheMind, {
          targets: { "target-player": [q.id] },
          reservePayment: pay(3),
        });
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-choice", [target.objectId]);
        expect(object(target).counters["named:sheen"]).toBe(3);
      }
      expect(count()).toBe(0);
      p.declareAttack(hero, target, { weaponIds: [p.card(trainingSword).objectId] });
      game.resolveCombatWithoutRetaliation();
      expect(object(target).zone).toBe(lethal ? "graveyard" : "field");
      expect(object(target).counters["named:sheen"] ?? 0).toBe(!lethal && marked ? 3 : 0);
      expect(count()).toBe(marked && lethal ? 3 : 0);
    });

/** @covers UAJGQFbXjs-a2 */
for (const n of [2, 3, 6])
  for (const move of [true, false])
    it(`may take all sheen on a champion hit and deals three more at three, sheen=${n}, move=${move}`, () => {
      const { game, p, q, hero, foe, object, pay, count } = sheenScenario(0, {
        reserve: 6,
        zones: {
          field: [trainingSword],
          hand: n === 2 ? [burnishedObelith] : copies(n / 3, seepIntoTheMind),
        },
      });
      if (n === 2) {
        p.activate(burnishedObelith, { reservePayment: pay(2) });
        passEffectsStack(game);
        announceTrigger(game, [foe]);
        passEffectsStack(game);
      } else
        for (const spell of p.cards(seepIntoTheMind)) {
          p.activate(spell, { reservePayment: pay(3), targets: { "target-player": [q.id] } });
          passEffectsStack(game);
          if (currentDecision(game)?.kind === "resolve-effect-choice")
            answerDecision(game, "resolve-effect-choice", [foe.objectId]);
          passEffectsStack(game);
        }
      expect(object(foe).counters["named:sheen"]).toBe(n);
      p.declareAttack(hero, foe, { weaponIds: [p.card(trainingSword).objectId] });
      advanceCombatToTrigger(game, "UAJGQFbXjs-a11001");
      passEffectsStack(game);
      expect(object(foe).damage).toBe(1);
      expect(count()).toBe(0);
      answerDecision(game, "resolve-optional-effect", move);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).counters["named:sheen"] ?? 0).toBe(move ? 0 : n);
      expect(count()).toBe(move ? n : 0);
      expect(object(foe).damage).toBe(move && n >= 3 ? 4 : 1);
    });
