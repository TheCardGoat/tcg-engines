import { describe, expect, it } from "vite-plus/test";
import { CARD_MOTION } from "@tcg/protocol/animations/timing";
import { programCards } from "@tcg/cyberpunk-cards";
import type { MatchState } from "@tcg/cyberpunk-engine";

import { CyberpunkTestEngine, P1, P2, c } from "../engine/fixtures/scenarios/shared";
import { cyberpunkAnimationScriptToAnimationPlans } from "./sharedEvents";

/**
 * A program must reach the resolving area before a choice. Only a completed
 * resolution can show the final move to trash. Both seats see public motion.
 */
function playProgram(program: (typeof programCards)[number]): {
  engine: CyberpunkTestEngine;
  instanceId: string;
  script: ReturnType<CyberpunkTestEngine["playCard"]>["animationScript"];
} {
  const engine = CyberpunkTestEngine.createWithFixture(
    {
      hand: [program],
      field: [
        { card: c.welcomeToNightCityRetailJackedInVoodooBoy, spent: false, hasLag: false },
        { card: c.welcomeToNightCityRetailFieldOperator, spent: false, hasLag: false },
      ],
      legendArea: [
        { card: c.welcomeToNightCityRetailVStreetkid, faceDown: false },
        { card: c.welcomeToNightCityRetailRiverWardDetectiveOnTheHunt, faceDown: true },
      ],
      gigArea: [
        { dieType: "d4", faceValue: 1 },
        { dieType: "d6", faceValue: 4 },
      ],
      eddies: 30,
    },
    {
      field: [
        {
          card: c.welcomeToNightCityRetailCorpoSecurity,
          spent: false,
          hasLag: false,
          powerModifier: 10,
        },
        { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false, hasLag: false },
        { card: c.welcomeToNightCityRetailDelamainCab, spent: false, hasLag: false },
      ],
      legendArea: [{ card: c.welcomeToNightCityRetailPanamPalmerNomadCavalry, faceDown: false }],
      eddies: 30,
    },
    { preserveDeckOrder: true, autoGainGig: false },
  );

  const instanceId = engine.getCardsInZone("hand", P1)[0]?.instanceId;
  if (!instanceId) throw new Error(`${program.id}: hand fixture is empty`);
  const play = engine.playCard(program, { as: P1 });
  return { engine, instanceId: String(instanceId), script: play.animationScript };
}

function planFor(
  script: ReturnType<CyberpunkTestEngine["playCard"]>["animationScript"],
  viewerSeatId: string,
  slug: string,
  state: MatchState,
) {
  const plans = cyberpunkAnimationScriptToAnimationPlans(script, {
    viewerSeatId,
    idPrefix: `program-sweep:${slug}:${viewerSeatId}`,
    state,
  });
  expect(plans.length).toBeGreaterThan(0);
  return plans[0]!;
}

describe("program play animation catalog sweep", () => {
  it("covers every program definition in the catalog", () => {
    expect(programCards.length).toBeGreaterThan(20);
    const ids = new Set(programCards.map((program) => program.id));
    expect(ids.size).toBe(programCards.length);
  });

  for (const program of programCards) {
    it(`${program.slug}: play animates the card and projects a valid plan`, () => {
      const { engine, instanceId, script } = playProgram(program);

      const moves = script.steps
        .filter((step) => step.kind === "cardMove")
        .filter((step) => step.cardId === instanceId);
      const state = engine.getState();
      const awaitingChoice = Boolean(state.G.turnMetadata.pendingChoice);
      const destination = awaitingChoice ? "resolving" : "trash";
      expect(state.G.cardIndex[instanceId]?.zone).toBe(destination);
      expect(moves).toHaveLength(awaitingChoice ? 1 : 2);
      expect(moves[0]).toMatchObject({
        fromZone: "hand",
        toZone: "resolving",
        presentation: "resolving-effect",
        durationMs: CARD_MOTION.transfer,
      });
      if (!awaitingChoice) {
        expect(moves[1]).toMatchObject({
          toZone: "trash",
          presentation: "resolved-effect",
          durationMs: CARD_MOTION.transfer,
        });
        expect(moves[1]!.startMs).toBeGreaterThan(moves[0]!.startMs + moves[0]!.durationMs);
      }
      for (const step of script.steps) {
        expect(step.startMs).toBeGreaterThanOrEqual(0);
        expect(step.durationMs).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(step.startMs + step.durationMs)).toBe(true);
      }

      for (const viewerSeatId of [P1, P2]) {
        const plan = planFor(script, viewerSeatId, program.slug, state);
        expect(plan.steps.length).toBeGreaterThan(0);
        const ownTransfer = plan.steps.find(
          (step) => step.type === "entityTransfer" && step.entity.id === instanceId,
        );
        expect(ownTransfer).toBeDefined();
      }
    });
  }
});
