import { describe, expect, it } from "vite-plus/test";
import { CyberpunkTestEngine, P1 } from "@cyberpunk-engine/testing/index.ts";
import {
  welcomeToNightCityRetailCorpoSecurity,
  welcomeToNightCityRetailPeaceOffering,
} from "@tcg/cyberpunk-cards";

const peaceOffering = welcomeToNightCityRetailPeaceOffering;

describe("Peace Offering", () => {
  it("resolves the Program to trash after it is played", () => {
    const engine = CyberpunkTestEngine.createWithFixture({
      hand: [peaceOffering],
      eddies: peaceOffering.cost,
      gigArea: [
        { dieType: "d4", faceValue: 4 },
        { dieType: "d6", faceValue: 5 },
      ],
    });

    engine.playCard(peaceOffering, { as: P1 });
    expect(engine.getState().G.turnMetadata.pendingChoice).toMatchObject({
      type: "chooseTarget",
      payload: { min: 2, max: 2, canDecline: true },
    });
    expect(engine.getCardsInZone("trash", P1)).toHaveLength(0);
    expect(engine.executeMove("resolveEffectTarget", { args: { pass: true } }, P1)).toMatchObject({
      success: true,
    });

    expect(
      engine.getCardsInZone("trash", P1).some((card) => card.definitionId === peaceOffering.id),
    ).toBe(true);
  });

  it("leaves the hand once played", () => {
    const engine = CyberpunkTestEngine.createWithFixture({
      hand: [peaceOffering],
      eddies: peaceOffering.cost,
      gigArea: [
        { dieType: "d4", faceValue: 4 },
        { dieType: "d6", faceValue: 5 },
      ],
    });

    engine.playCard(peaceOffering, { as: P1 });

    expect(
      engine.getCardsInZone("hand", P1).some((card) => card.definitionId === peaceOffering.id),
    ).toBe(false);
  });

  it("preserves the Gig count (never destroys or creates Gigs)", () => {
    const engine = CyberpunkTestEngine.createWithFixture({
      hand: [peaceOffering],
      eddies: peaceOffering.cost,
      gigArea: [
        { dieType: "d4", faceValue: 4 },
        { dieType: "d6", faceValue: 5 },
      ],
    });
    const gigsBefore = engine.getGigCount(P1);

    engine.playCard(peaceOffering, { as: P1 });

    expect(engine.getGigCount(P1)).toBe(gigsBefore);
  });

  it("spends eddies equal to the printed cost", () => {
    const engine = CyberpunkTestEngine.createWithFixture({
      hand: [peaceOffering],
      eddies: peaceOffering.cost,
      gigArea: [{ dieType: "d4", faceValue: 4 }],
    });
    const eddiesBefore = engine.getEddies(P1);

    engine.playCard(peaceOffering, { as: P1 });

    expect(engine.getEddies(P1)).toBe(eddiesBefore - peaceOffering.cost);
  });

  it("sets a Gig's face value to match another selected Gig (source -> target)", () => {
    const engine = CyberpunkTestEngine.createWithFixture({
      hand: [peaceOffering],
      eddies: peaceOffering.cost,
      gigArea: [
        { dieType: "d4", faceValue: 4 },
        { dieType: "d6", faceValue: 5 },
      ],
    });

    engine.playCard(peaceOffering, { as: P1 });
    const d4 = engine.findGigIdByType(P1, "d4");
    const d6 = engine.findGigIdByType(P1, "d6");
    engine.resolveEffectTargetIds([d4, d6], { as: P1 });

    expect(engine.getGigDice(P1).find((die) => die.id === d6)?.faceValue).toBe(4);
  });

  it("draws 1 when the copy would create a value-pair (same value on two Gigs)", () => {
    const engine = CyberpunkTestEngine.createWithFixture(
      {
        hand: [peaceOffering],
        deck: [welcomeToNightCityRetailCorpoSecurity],
        eddies: peaceOffering.cost,
        gigArea: [
          { dieType: "d4", faceValue: 3 },
          { dieType: "d6", faceValue: 6 },
        ],
      },
      {},
      { preserveDeckOrder: true },
    );

    engine.playCard(peaceOffering, { as: P1 });
    const d4 = engine.findGigIdByType(P1, "d4");
    const d6 = engine.findGigIdByType(P1, "d6");
    engine.resolveEffectTargetIds([d4, d6], { as: P1 });

    expect(engine.getCardsInZone("hand", P1).map((card) => card.definitionId)).toContain(
      welcomeToNightCityRetailCorpoSecurity.id,
    );
  });
});
