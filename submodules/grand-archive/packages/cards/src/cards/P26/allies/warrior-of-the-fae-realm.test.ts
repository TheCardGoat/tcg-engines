import { transferObjects } from "../../../testing/entry-condition-response.ts";
import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
  declareResolvedAttack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { emberslash } from "../../PRD/attacks/emberslash.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { warriorOfTheFaeRealm } from "./warrior-of-the-fae-realm.ts";
import { it, expect } from "vitest";

/** @covers eRcqucBKhX-a2 */
for (const fromMemory of [true, false])
  for (const mode of ["allow", "decline", "control", "regain", "leave", "replay", "later"])
    it(`saves only the chosen Sword attack for a subsequent turn, memory=${fromMemory}, ${mode}`, () => {
      const give = transferObjects("ALLY", "opponent"),
        take = transferObjects("ALLY", "controller");
      const { game, p, q, object, pay } = cardScenario(warriorOfTheFaeRealm, {
        reserve: 10,
        matching: false,
        zones: {
          hand: [
            warriorOfTheFaeRealm,
            give,
            take,
            reclaim,
            trainingSword,
            ...(fromMemory ? [] : [emberslash]),
          ],
          memory: fromMemory ? [emberslash, emberslash] : [emberslash],
          "main-deck": copies(9),
        },
        opponent: { "main-deck": copies(9) },
      });
      const sword = p.cards(emberslash, { zone: fromMemory ? "memory" : "hand" })[0]!,
        hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!,
        warrior = p.card(warriorOfTheFaeRealm),
        top = p.zone("main-deck")[0]!;
      p.activate(warrior, { reservePayment: pay(3) });
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", mode !== "decline");
      if (mode === "decline") {
        passEffectsStack(game);
        expect(object(sword).zone).toBe(fromMemory ? "memory" : "hand");
        expect(object(top).zone).toBe("main-deck");
        return;
      }
      const choose = (ids: readonly (typeof sword.objectId)[]) =>
          answerDecision(game, "resolve-effect-choice", ids),
        before = game.state;
      expect(() => choose([p.card(trainingSword).objectId])).toThrow();
      expect(() => choose([p.card(reclaim).objectId])).toThrow();
      expect(() => choose([])).toThrow();
      expect(game.state).toEqual(before);
      choose([sword.objectId]);
      passEffectsStack(game);
      expect(object(top).zone).toBe("memory");
      expect(object(sword).zone).toBe("banishment");
      const activate = () =>
        p.activate(sword, { attackAttackerId: hero.objectId, reservePayment: pay(1) });
      expect(() => activate()).toThrow();
      expect(game.state.delayedTriggers).toHaveLength(0);
      if (mode === "leave" || mode === "replay") {
        p.activate(reclaim, {
          targets: { "target-1": [warrior.objectId] },
          reservePayment: pay(2),
        });
        passEffectsStack(game);
        if (mode === "replay") {
          p.activate(warrior, { reservePayment: pay(3) });
          passEffectsStack(game);
          if (currentDecision(game)) answerDecision(game, "resolve-optional-effect", false);
          passEffectsStack(game);
        }
      }
      advanceToMain(game, p.id, game.state.turn.number);
      if (mode === "later") advanceToMain(game, p.id, game.state.turn.number);
      if (mode === "control" || mode === "regain") {
        p.activate(give);
        passEffectsStack(game);
        expect(object(warrior).controllerId).toBe(q.id);
        expect(() => activate()).toThrow();
        if (mode === "regain") {
          p.activate(take);
          passEffectsStack(game);
          expect(object(warrior).controllerId).toBe(p.id);
        }
      }
      const allowed = ["allow", "later", "regain"].includes(mode);
      expect(
        p
          .legalCommands()
          .some(({ command: c }) => c.move === "activate-card" && c.cardId === sword.objectId),
      ).toBe(allowed);
      if (!allowed) {
        expect(() => activate()).toThrow();
        expect(object(sword).zone).toBe("banishment");
        return;
      }
      expect(() => p.activate(sword, { attackAttackerId: hero.objectId })).toThrow();
      activate();
      passEffectsStack(game);
      declareResolvedAttack(game, hero.objectId, foe.objectId, "later Sword attack");
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(2);
      expect(object(sword).zone).toBe("graveyard");
    });
