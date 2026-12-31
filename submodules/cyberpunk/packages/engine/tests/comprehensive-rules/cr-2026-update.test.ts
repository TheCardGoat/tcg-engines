import { describe, expect, it } from "vite-plus/test";
import {
  welcomeToNightCityRetailCorpoSecurity as security,
  welcomeToNightCityRetailBonnieAndClyde as bonnie,
  welcomeToNightCityRetailMuamarReyesElCapitan as muamar,
  welcomeToNightCityRetailDelamainCab as cab,
  welcomeToNightCityRetailFieldOperator as operator,
  welcomeToNightCityRetailFloorIt as floorIt,
  welcomeToNightCityRetailJackieWellesMamaSFavorite as jackie,
  welcomeToNightCityRetailLizzyWizzyDelicateWeapon as lizzy,
  welcomeToNightCityRetailMaelstromZealots as zealots,
  welcomeToNightCityRetailMantisBlades as blades,
  welcomeToNightCityRetailPepeNajarroWorkingDoubles as pepe,
  welcomeToNightCityRetailPlacideVoodooSentinel as placide,
  welcomeToNightCityRetailRebootOptics as reboot,
  welcomeToNightCityRetailRiverWardDetectiveOnTheHunt as river,
  welcomeToNightCityRetailViktorVektorDropYourIllusions as viktor,
  welcomeToNightCityRetailSwordwiseHuscle as swordwise,
  welcomeToNightCityRetailTheRelicExperimentalBiochip as relic,
  welcomeToNightCityRetailValentinoGuerrera as guerrera,
  welcomeToNightCityRetailZetatechFaceplate as faceplate,
} from "@tcg/cyberpunk-cards";
import { CyberpunkTestEngine, P1, P2 } from "../../src/testing/index.ts";
import { cover } from "./covered-rules.ts";
import { computeEffectiveCost } from "../../src/moves/compute-effective-cost.ts";

describe("October 2026 comprehensive rules", () => {
  it("checks an ATTACK condition when its pending effect resolves", () => {
    cover("10.16.1.1");
    const engine = CyberpunkTestEngine.createWithFixture({
      field: [{ card: pepe, hasLag: false, attachedGears: [faceplate] }],
      legendArea: [{ card: jackie, faceDown: false, spent: true }],
      gigArea: [
        { dieType: "d6", faceValue: 2 },
        { dieType: "d8", faceValue: 3 },
      ],
    });
    engine.judgeSpendCard(jackie, { as: P1 });
    engine.attackRival(pepe, { as: P1 });
    const pending = engine.getPrompt(P1).choice;
    if (pending?.type !== "chooseTrigger")
      throw new Error("Expected both attack and spend effects");
    const faceplateEffect = pending.payload.options.find(
      (option) => option.cardName === faceplate.displayName,
    );
    if (!faceplateEffect) throw new Error("Expected Faceplate");
    engine.executeMove("resolveTrigger", { args: { triggerId: faceplateEffect.triggerId } }, P1);
    engine.resolveAdjustGig(engine.findGigIdByType(P1, "d8"), 2, { as: P1 });
    const ready = engine.getState().G.turnMetadata.pendingChoice;
    if (!ready || ready.type !== "chooseTarget")
      throw new Error("Expected Pepe to offer its ready effect");
    engine.resolveEffectTargetIds([engine.findCardId(jackie, "legendArea", P1)], { as: P1 });
    expect(engine.getCard(jackie, "legendArea", P1).meta.spent).toBe(false);
  });

  it("resolves fight and defeat triggers after the loser has been defeated", () => {
    cover("11.4.3");
    const engine = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: zealots, hasLag: false }] },
      {
        field: [{ card: operator, spent: true, attachedGears: [blades] }],
        legendArea: [{ card: river, faceDown: false }],
        deck: [security, security],
      },
      { preserveDeckOrder: true },
    );
    engine.attackUnit(zealots, operator, { as: P1 });
    engine.resolveFullFight({ as: P1 });
    expect(engine.getCardsInZone("trash", P1).map((card) => card.definitionId)).toContain(
      zealots.id,
    );
    expect(engine.getCardsInZone("trash", P2).map((card) => card.definitionId)).toContain(
      operator.id,
    );
    expect(engine.getAttackState()).toBeNull();
    const choice = engine.getState().G.turnMetadata.pendingChoice;
    if (!choice || choice.type !== "scry") throw new Error("Expected River's pending scry");
    engine.resolveScryTo("trash", [choice.payload.revealedCardIds[0]!], { as: P2 });
  });

  it("moves a defeated host and Gear to trash before resolving the Gear effect", () => {
    cover("11.6", "11.6.2", "11.6.3", "11.6.3.1", "11.23.3");
    const engine = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: operator, spent: true, attachedGears: [relic] }], trash: [swordwise] },
      { field: [{ card: cab, spent: false, hasLag: false, powerModifier: 5 }] },
      { activePlayerId: P2 },
    );
    engine.attackUnit(cab, operator, { as: P2 });
    engine.resolveFullFight({ as: P2 });
    expect(engine.getCardsInZone("trash", P1).map((card) => card.definitionId)).toEqual(
      expect.arrayContaining([operator.id, relic.id]),
    );
    const choice = engine.getState().G.turnMetadata.pendingChoice;
    if (!choice || choice.type !== "chooseTarget") throw new Error("Expected Relic choice");
    engine.resolveEffectTarget(swordwise, { as: P1 });
    expect(engine.getCardsInZone("deck", P1).at(-1)?.definitionId).toBe(operator.id);
    expect(engine.getCardsInZone("trash", P1).map((card) => card.definitionId)).toContain(relic.id);
  });

  it("ignores a cost reduction when River plays Cyberware for free", () => {
    cover("11.11.4.2");
    const engine = CyberpunkTestEngine.createWithFixture({
      hand: [faceplate, faceplate],
      field: [{ card: viktor }],
      legendArea: [{ card: river, faceDown: false, spent: false }],
      eddies: 0,
    });
    expect(
      computeEffectiveCost(engine.getState(), engine.findCardId(faceplate, "hand", P1), P1),
    ).toBe(1);
    engine.activateAbility(river, 1, { as: P1 });
    engine.resolveEffectTarget(faceplate, {
      as: P1,
      allowPendingChoice: true,
      reason: "Choose the Gear's host",
    });
    engine.resolveEffectTarget(viktor, { as: P1 });
    expect(
      computeEffectiveCost(engine.getState(), engine.findCardId(faceplate, "hand", P1), P1),
    ).toBe(faceplate.cost);
    expect(engine.getEddies(P1)).toBe(0);
    expect(engine.getCard(viktor, "field", P1).meta.attachedGearIds).toHaveLength(1);
    expect(engine.getEvents("cardPlayed")).toContainEqual(
      expect.objectContaining({ playerId: P1, cost: 0 }),
    );
  });

  it("applies the friendly restriction to both Gear host types", () => {
    cover("10.1.5");
    const engine = CyberpunkTestEngine.createWithFixture(
      {
        hand: [faceplate],
        field: [viktor],
        legendArea: [{ card: river, faceDown: false }],
        eddies: 2,
      },
      { field: [operator], legendArea: [{ card: jackie, faceDown: false }] },
    );
    expect(
      engine.expectFailure(() => engine.attachGear(faceplate, operator, { as: P1 })).success,
    ).toBe(false);
    expect(
      engine.expectFailure(() => engine.attachGear(faceplate, jackie, { as: P1 })).success,
    ).toBe(false);
    engine.attachGear(faceplate, river, { as: P1 });
    expect(engine.getCard(river, "legendArea", P1).meta.attachedGearIds).toHaveLength(1);
  });

  it("bottom-decks the Program that Lizzy plays for free", () => {
    cover("11.15.3");
    const engine = CyberpunkTestEngine.createWithFixture({ hand: [lizzy, reboot], eddies: 5 });
    engine.playCard(lizzy, { as: P1 });
    engine.resolveEffectTarget(reboot, { as: P1 });
    expect(engine.getCardsInZone("deck", P1).at(-1)?.definitionId).toBe(reboot.id);
    const programId = engine.findCardId(reboot, "deck", P1);
    expect(
      engine
        .getEvents("cardMoved")
        .filter((event) => event.cardId === programId && event.toZone === "trash"),
    ).toHaveLength(0);
    expect(engine.getCardsInZone("trash", P1).map((card) => card.definitionId)).not.toContain(
      reboot.id,
    );
  });

  it("fight-only defeat protection does not prevent defeat by a Program", () => {
    cover("11.4.2.3.3");
    const engine = CyberpunkTestEngine.createWithFixture(
      {
        field: [{ card: operator, spent: false }],
        legendArea: [{ card: muamar, faceDown: true }],
        eddies: 1,
      },
      { hand: [bonnie], eddies: 3 },
    );
    engine.callLegend(muamar, { as: P1 });
    engine.resolveChooseEffect("protect", { as: P1 });
    engine.resolveEffectTarget(operator, { as: P1 });
    engine.judgeSetTurnMetadata({ activePlayerId: P2 }, { as: P1 });
    engine.playCard(bonnie, { as: P2 });
    engine.resolveEffectTarget(operator, { as: P2 });
    expect(engine.getCardsInZone("trash", P1).map((card) => card.definitionId)).toContain(
      operator.id,
    );
  });

  it("cannot use Blocker to redirect the attack to the same ready defender", () => {
    cover("11.28.3.1");
    const engine = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: guerrera, hasLag: false }], gigArea: [{ dieType: "d8", faceValue: 5 }] },
      { field: [{ card: security, spent: false }], gigArea: [{ dieType: "d4", faceValue: 1 }] },
    );
    engine.attackUnit(guerrera, security, { as: P1 });
    engine.resolveAttack({ as: P1 });
    const result = engine.expectFailure(() => engine.useBlocker(security, { as: P2 }));
    expect(result.errorCode).toBe("ALREADY_DEFENDING");
    expect(engine.getCard(security, "field", P2).meta.spent).toBe(false);
  });

  for (const timing of ["play", "attack"] as const) {
    it(`resolves Placide's shared PLAY and ATTACK effect on ${timing}`, () => {
      cover("10.17.1");
      const engine = CyberpunkTestEngine.createWithFixture(
        timing === "play"
          ? { hand: [placide, floorIt], eddies: 5 }
          : { field: [{ card: placide, hasLag: false }], hand: [floorIt] },
        { field: [{ card: security, spent: true }] },
      );
      if (timing === "play") engine.playCard(placide, { as: P1 });
      else engine.attackRival(placide, { as: P1 });
      engine.resolveDiscardFromHand([floorIt], { as: P1 });
      engine.resolveEffectTarget(security, { as: P1 });
      expect(engine.getCardsInZone("deck", P2).at(-1)?.definitionId).toBe(security.id);
    });
  }
});
