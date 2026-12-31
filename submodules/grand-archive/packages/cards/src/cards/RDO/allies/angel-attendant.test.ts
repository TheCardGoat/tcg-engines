import { playImbueEntry } from "../../../testing/imbued-entry.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { angelAttendant } from "./angel-attendant.ts";
import { proveDeathDraw } from "../../../testing/death-draw.ts";
import { ferventBeastmaster } from "../../DOA/allies/fervent-beastmaster.ts";

/** @covers 92mnQJPfR8-a1 */
describe("Angel Attendant — Imbue keyword", () => {
  proveImbueKeyword({
    card: angelAttendant,
    cost: { kind: "reserve", amount: 2 },
    threshold: 1,
    requirement: "advanced",
  });
});

/** @covers 92mnQJPfR8-a3 */
describe("angelAttendant death draw", () =>
  proveDeathDraw({
    card: angelAttendant,
    abilityId: "92mnQJPfR8-a3",
    attacker: ferventBeastmaster,
  }));

/** @covers 92mnQJPfR8-a2 */
for (const reveal of [true, false])
  for (const count of [0, 1, 2])
    it(`intercepts only while imbued and cannot retaliate at zero power, advanced=${count}, reveal=${reveal}`, () => {
      const { game, p, q, object, imbued, source } = playImbueEntry(
        angelAttendant,
        stormSlime,
        2,
        count,
        reveal,
        {
          zones: { "main-deck": copies(3) },
          opponent: { field: [giantTortoise], "main-deck": copies(3) },
        },
      );
      const hero = p.zone("field")[0]!,
        foe = q.card(giantTortoise);
      const active = reveal && count >= 1;
      expect(imbued).toBe(active);
      const keywords = grandArchiveObjectActiveKeywords(game.program, game.state, object(source));
      expect(keywords.some((k) => k.name === "intercept")).toBe(active);

      advanceToMain(game, q.id);
      q.declareAttack(foe, hero);
      passEffectsStack(game);
      if (active) {
        answerDecision(game, "resolve-optional-effect", true);
        passEffectsStack(game);
        expect(game.state.combat?.targetIds).toEqual([source.objectId]);
      }
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(foe.objectId)).toBe(0);
      expect(game.markedDamage(source.objectId)).toBe(Number(active));
      expect(object(hero).damage).toBe(Number(!active));
    });
