import { expect, it } from "vitest";
import type { GrandArchiveTestCardDefinition } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies, resumeScenario } from "./card-scenario.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";
import {
  grantTestChampionLevel,
  createClassBonusTestChampion,
  enableAllTestElements,
} from "./class-bonus-test-champion.ts";
import { steadyVerse } from "../cards/FTC/actions/steady-verse.ts";
import { backstep } from "../cards/P24/actions/backstep.ts";
import { giantTortoise } from "../cards/DOA/allies/giant-tortoise.ts";

export function proveTopFiveActivation(
  source: GrandArchiveTestCardDefinition,
  mode: "Ranger" | "music",
) {
  const ranger = mode === "Ranger";
  const requiredLevel = ranger ? 2 : 1;
  const action = ranger ? backstep : steadyVerse;
  for (const branch of [
    "low level",
    ...(ranger ? ["no class"] : ["memory"]),
    "deck",
    "decline",
    "empty",
  ]) {
    it(`plays a ${mode} action before ordering only the remaining cards, ${branch}`, () => {
      const champion = grantTestChampionLevel(
        enableAllTestElements(
          createClassBonusTestChampion(source, branch !== "no class", "activation-discount"),
        ),
        requiredLevel - Number(branch === "low level"),
      );
      const { game, p, q, object, pay } = cardScenario(source, {
        champion,
        reserve: 3,
        zones: {
          hand: [source],
          memory: [action],
          "main-deck": [action, giantTortoise, ...copies(3), action, giantTortoise],
        },
      });
      const enemy = q.zone("field")[0]!,
        deck = p.zone("main-deck"),
        memory = p.card(action, { zone: "memory" });
      p.activate(source, { reservePayment: pay(3) });
      passEffectsStack(game);
      if (branch === "low level" || branch === "no class") {
        expect(game.state.decision).toBeNull();
        expect(p.zone("main-deck")).toEqual(deck);
        return;
      }
      const selected = branch === "memory" ? memory : deck[0]!;
      const before = game.state;
      for (const illegal of [deck[1]!, deck[5]!, ...(ranger ? [memory] : [])]) {
        expect(() => answerDecision(game, "resolve-effect-choice", [illegal.objectId])).toThrow();
        expect(game.state).toEqual(before);
      }
      answerDecision(game, "resolve-effect-choice", branch === "empty" ? [] : [selected.objectId]);
      if (branch !== "empty") {
        answerDecision(game, "resolve-optional-effect", true);
        const targets = ranger ? { "target-1": [enemy.objectId] } : undefined;
        expect(() =>
          answerDecision(game, "announce-effect-activation", {
            targets,
            reservePayment: [{ kind: "card", cardId: memory.objectId }],
          }),
        ).toThrow();
        if (ranger) expect(() => answerDecision(game, "announce-effect-activation", {})).toThrow();
        answerDecision(
          game,
          "announce-effect-activation",
          branch === "decline" ? false : ranger ? { targets } : {},
        );
      }
      const paid = branch === "deck" || branch === "memory";
      if (paid) expect(object(selected).zone).toBe("effects-stack");
      const restored = resumeScenario(game);
      const bottom = deck.slice(branch === "deck" ? 1 : 0, 5).reverse();
      expect(() =>
        answerDecision(
          restored.game,
          "resolve-effect-choice",
          deck.slice(1, 6).map((c) => c.objectId),
        ),
      ).toThrow();
      answerDecision(
        restored.game,
        "resolve-effect-choice",
        bottom.map((c) => c.objectId),
      );
      expect(restored.p.zone("main-deck")).toEqual([...deck.slice(5), ...bottom]);
      expect(restored.object(enemy).states.has("distant")).toBe(false);
      passEffectsStack(restored.game);
      expect(restored.game.state.decision).toBeNull();
      expect(restored.object(enemy).states.has("distant")).toBe(paid && ranger);
      expect(restored.object(deck[5]!).zone).toBe(!paid ? "main-deck" : ranger ? "hand" : "memory");
      expect(restored.p.zone("memory")).toHaveLength(
        4 + Number(paid && !ranger) - Number(branch === "memory"),
      );
      if (paid) expect(restored.object(selected).zone).toBe("graveyard");
    });
  }
}
