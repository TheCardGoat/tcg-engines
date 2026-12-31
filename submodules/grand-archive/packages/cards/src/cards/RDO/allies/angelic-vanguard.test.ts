import { playImbueEntry } from "../../../testing/imbued-entry.ts";
import {
  answerDecision,
  advanceToMain,
  passEffectsStack,
  resolveWithRetaliator,
} from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { angelicVanguard } from "./angelic-vanguard.ts";

/** @covers aKjX6INGkV-a1 */
describe("Angelic Vanguard — Imbue keyword", () => {
  proveImbueKeyword({
    card: angelicVanguard,
    cost: { kind: "reserve", amount: 3 },
    threshold: 2,
    requirement: "advanced",
  });
});

/** @covers aKjX6INGkV-a2 */
for (const reveal of [true, false])
  for (const count of [1, 2, 3])
    it(`grants Intercept only while imbued and resolves retaliation, advanced=${count}, reveal=${reveal}`, () => {
      const { game, p, q, object, imbued, source } = playImbueEntry(
        angelicVanguard,
        stormSlime,
        3,
        count,
        reveal,
        {
          zones: { "main-deck": copies(3) },
          opponent: { field: [giantTortoise], "main-deck": copies(3) },
        },
      );
      const hero = p.zone("field")[0]!,
        foe = q.card(giantTortoise);
      const active = reveal && count >= 2;
      expect(imbued).toBe(active);
      const keywords = grandArchiveObjectActiveKeywords(game.program, game.state, object(source));
      expect(keywords.some((k) => k.name === "intercept")).toBe(active);
      expect(keywords.some((k) => k.name === "retort" && k.value === 2)).toBe(active);
      advanceToMain(game, q.id);
      q.declareAttack(foe, hero);
      passEffectsStack(game);
      if (active) {
        answerDecision(game, "resolve-optional-effect", true);
        passEffectsStack(game);
        expect(game.state.combat?.targetIds).toEqual([source.objectId]);
        resolveWithRetaliator(game, source);
      } else game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(foe.objectId)).toBe(active ? 4 : 0);
      expect(game.markedDamage(source.objectId)).toBe(Number(active));
      expect(object(hero).damage).toBe(Number(!active));
    });
