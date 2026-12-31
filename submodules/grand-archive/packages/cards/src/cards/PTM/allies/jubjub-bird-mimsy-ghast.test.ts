import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, resumeScenario } from "../../../testing/card-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { jubjubBirdMimsyGhast } from "./jubjub-bird-mimsy-ghast.ts";
import { it, expect } from "vitest";

/** @covers uzFmjocICd-a2 */
for (const mode of ["source leaves", "copy leaves", "decline", "no target"])
  it(`changes only another friendly ally to Drib Bujbuj, ${mode}`, () => {
    const { game, p, q, object, pay, stat } = cardScenario(jubjubBirdMimsyGhast, {
      reserve: 5,
      zones: {
        field: mode === "no target" ? [] : [giantTortoise],
        hand: [jubjubBirdMimsyGhast, reclaim],
      },
      opponent: { field: [woodlandSquirrels] },
    });
    const bird = p.card(jubjubBirdMimsyGhast);
    p.activate(bird, { reservePayment: pay(3) });
    passEffectsStack(game);
    if (mode === "no target") {
      expect(currentDecision(game)).toBeFalsy();
      expect(object(bird).zone).toBe("field");
      return;
    }
    const copy = p.card(giantTortoise);
    announceTrigger(game, [copy], [[bird], [p.zone("field")[0]!], [q.card(woodlandSquirrels)]]);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", mode !== "decline");
    passEffectsStack(game);
    const stealth = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(copy)).some(
        (k) => k.name === "stealth",
      );
    if (mode === "decline") {
      expect(stat(copy, "life")).toBe(6);
      expect(stealth()).toBe(false);
      return;
    }
    expect(object(copy)).toMatchObject({
      nameOverride: "Drib Bujbuj",
      activeDefinitionId: jubjubBirdMimsyGhast.canonicalId,
      definitionId: giantTortoise.canonicalId,
    });
    expect(stat(copy, "power")).toBe(3);
    expect(stat(copy, "life")).toBe(3);
    expect(stealth()).toBe(true);
    expect(object(bird).zone).toBe("field");
    const leaving = mode === "source leaves" ? bird : copy;
    p.activate(reclaim, { targets: { "target-1": [leaving.objectId] }, reservePayment: pay(2) });
    passEffectsStack(game);
    expect(object(leaving).zone).toBe("hand");
    if (mode === "copy leaves") {
      expect(object(copy).nameOverride).toBeUndefined();
      expect(object(copy).activeDefinitionId).toBeUndefined();
      expect(stat(copy, "life")).toBe(6);
      expect(stealth()).toBe(false);
    } else {
      const restored = resumeScenario(game);
      expect(restored.object(copy).nameOverride).toBe("Drib Bujbuj");
      expect(restored.stat(copy, "power")).toBe(3);
      expect(stealth()).toBe(true);
    }
  });
