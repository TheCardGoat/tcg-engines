import { describe, expect, it } from "vite-plus/test";
import {
  edgerunneropens1GutsRebeccaSCarnage as guts,
  welcomeToNightCityRetailFieldOperator as unit,
  prm01RebeccaHavingAMoment as legend,
  welcomeToNightCityRetailMaxtacSuppressionTeam as attacker,
} from "@tcg/cyberpunk-cards";
import { getEffectivePower } from "../../active-effects/index.ts";
import { CyberpunkTestEngine, P1, P2 } from "../../testing/index.ts";

describe("Guts — Rebecca’s Carnage (CR 4.10.1, 11.9)", () => {
  it("uses the Edgerunner Open textless Gear metadata", () => {
    expect(guts).toMatchObject({
      type: "gear",
      color: "red",
      cost: 2,
      power: 2,
      ram: null,
      hasSellTag: true,
      printNumber: "055",
      classifications: [],
      abilities: [],
    });
    expect(guts.rulesText).toBeUndefined();
  });

  it("equips to a friendly Unit and grants two power only to its host", () => {
    const engine = CyberpunkTestEngine.createWithFixture({
      hand: [guts],
      field: [unit, attacker],
      eddies: 2,
    });
    engine.spendAllLegends();
    engine.attachGear(guts, unit);
    const host = engine.getCard(unit, "field", P1);
    expect(engine.getCard(guts, "field", P1).meta.attachedToId).toBe(host.instanceId);
    expect(getEffectivePower(engine.getState(), host.instanceId)).toBe(unit.power + 2);
    expect(
      getEffectivePower(engine.getState(), engine.getCard(attacker, "field", P1).instanceId),
    ).toBe(attacker.power);
    expect(engine.getEddies(P1)).toBe(0);
    expect(engine.getLastActionLog()).toMatchObject({
      messageKey: "move.playCard.gear",
      params: { cardName: guts.displayName, cost: 2, attachedToName: unit.displayName },
    });
  });

  it("equips to a friendly face-up Legend", () => {
    const engine = CyberpunkTestEngine.createWithFixture({
      hand: [guts],
      legendArea: [{ card: legend, faceDown: false }],
      eddies: 2,
    });
    engine.attachGear(guts, legend);
    expect(engine.getCard(legend, "legendArea", P1).meta.attachedGearIds).toHaveLength(1);
  });

  it("rejects a face-down Legend before taking payment", () => {
    const engine = CyberpunkTestEngine.createWithFixture({
      hand: [guts],
      legendArea: [{ card: legend, faceDown: true }],
      eddies: 2,
    });
    expect(engine.expectFailure(() => engine.attachGear(guts, legend)).errorCode).toBe(
      "INVALID_ATTACH_TARGET",
    );
    expect(engine.getEddies(P1)).toBe(2);
  });

  it("rejects a rival Unit", () => {
    const engine = CyberpunkTestEngine.createWithFixture(
      { hand: [guts], eddies: 2 },
      { field: [unit] },
    );
    expect(engine.expectFailure(() => engine.attachGear(guts, unit)).errorCode).toBe(
      "INVALID_ATTACH_TARGET",
    );
    expect(engine.getCard(unit, "field", P2).meta.attachedGearIds).toHaveLength(0);
  });

  it("cannot enter the field unattached", () => {
    const engine = CyberpunkTestEngine.createWithFixture({
      hand: [guts],
      field: [unit],
      eddies: 2,
    });
    expect(engine.expectFailure(() => engine.playCard(guts)).errorCode).toBe(
      "INVALID_ATTACH_TARGET",
    );
    expect(engine.getCard(guts, "hand", P1).definitionId).toBe(guts.id);
  });

  it("rejects insufficient payment after choosing a legal host", () => {
    const engine = CyberpunkTestEngine.createWithFixture({
      hand: [guts],
      field: [unit],
      eddies: 1,
    });
    engine.spendAllLegends();
    expect(engine.expectFailure(() => engine.attachGear(guts, unit)).errorCode).toBe(
      "INSUFFICIENT_EDDIES",
    );
    expect(engine.getEddies(P1)).toBe(1);
  });

  it("sells for a single Eddie despite having a printed cost of two", () => {
    const engine = CyberpunkTestEngine.createWithFixture({ hand: [guts], eddies: 0 });
    engine.sellCard(guts);
    expect(engine.getEddies(P1)).toBe(1);
    expect(engine.getCard(guts, "eddieArea", P1).meta).toMatchObject({
      faceDown: true,
      spent: false,
    });
  });

  it("moves to the trash with a host defeated in a fight (11.6.3)", () => {
    const engine = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: unit, spent: true, hasLag: false, attachedGears: [guts] }] },
      { field: [{ card: attacker, spent: false, hasLag: false }] },
    );
    engine.judgeSetTurnMetadata({ activePlayerId: P2 }, { as: P1 });
    engine.attackUnit(attacker, unit, { as: P2 });
    engine.resolveFullFight({ as: P2 });
    expect(engine.getCardsInZone("trash", P1).map((c) => c.definitionId)).toEqual(
      expect.arrayContaining([unit.id, guts.id]),
    );
  });
});
