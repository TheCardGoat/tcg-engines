import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import { gd04Gundam067 } from "./067-gundam.ts";

describe("∀ Gundam (GD04-067)", () => {
  it("prompts for a keyword Unit in trash, then copies only the chosen Unit's keywords", () => {
    const chosenKeywordUnit = createMockUnit({
      name: "Chosen Keyword Unit",
      keywordEffects: [{ keyword: "Repair" }, { keyword: "Blocker" }],
    });
    const otherKeywordUnit = createMockUnit({
      name: "Other Keyword Unit",
      keywordEffects: [{ keyword: "Breach", value: 2 }],
    });
    const unitWithoutKeywords = createMockUnit({ name: "Unit Without Keywords" });
    const engine = GundamTestEngine.create({
      play: [gd04Gundam067],
      trash: [chosenKeywordUnit, otherKeywordUnit, unitWithoutKeywords],
      resourceArea: activeResources(5),
      deck: 3,
    });
    const p1 = engine.asPlayer(PLAYER_ONE);
    const turnAId = p1.getCardsInZone("battleArea")[0]!;
    const [chosenKeywordUnitId, otherKeywordUnitId, unitWithoutKeywordsId] =
      p1.getCardsInZone("trash");

    expectSuccess(p1.activateAbility(turnAId, 0));
    const prompt = p1.getBoardView().pendingChoice;
    expect(prompt).toMatchObject({
      kind: "targetSelection",
      controllerId: PLAYER_ONE,
      sourceCardId: turnAId,
      minTargets: 1,
      maxTargets: 1,
      legalTargetIds: [chosenKeywordUnitId, otherKeywordUnitId],
    });
    expect(prompt?.kind === "targetSelection" ? prompt.legalTargetIds : []).not.toContain(
      unitWithoutKeywordsId,
    );
    expectSuccess(p1.resolveEffect({ targets: [chosenKeywordUnitId!] }));

    const visibleCard = p1.getVisibleCard(turnAId);
    expect(visibleCard?.effectiveAp).toBe(5);
    expect(visibleCard?.keywords).toEqual(expect.arrayContaining(["Repair", "Blocker"]));
    expect(visibleCard?.keywords).not.toContain("Breach");

    expectSuccess(p1.passPhase());
    expectSuccess(engine.asPlayer(PLAYER_TWO).passActionStep());
    expectSuccess(p1.passActionStep());

    expect(p1.getVisibleCard(turnAId)?.effectiveAp).toBe(4);
    expect(p1.getVisibleCard(turnAId)?.keywords).not.toEqual(
      expect.arrayContaining(["Repair", "Blocker"]),
    );
  });

  // Publisher correction 02_157. The source can be in either player's trash.
  it("can copy the opponent's Unit and leaves that card in its owner's trash", () => {
    const engine = GundamTestEngine.create(
      {
        play: [gd04Gundam067],
        trash: [createMockUnit({ keywordEffects: [{ keyword: "Repair", value: 2 }] })],
        resourceArea: activeResources(5),
        deck: 3,
      },
      {
        trash: [
          createMockUnit({ keywordEffects: [{ keyword: "FirstStrike" }] }),
          createMockUnit({}),
        ],
      },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    const p2 = engine.asPlayer(PLAYER_TWO);
    const source = p1.getCardsInZone("battleArea")[0]!;
    const friendly = p1.getCardsInZone("trash")[0]!;
    const [enemy, ineligible] = p2.getCardsInZone("trash");

    expectSuccess(p1.activateAbility(source, 0));
    const choice = p1.getBoardView().pendingChoice;
    if (choice?.kind !== "targetSelection") throw new Error("Missing keyword source selection");
    expect(choice.controllerId).toBe(PLAYER_ONE);
    expect(choice.legalTargetIds).toHaveLength(2);
    expect(choice.legalTargetIds).toEqual(expect.arrayContaining([enemy, friendly]));
    expect(choice.legalTargetIds).not.toContain(ineligible);
    expectSuccess(p1.resolveEffect({ targets: [enemy!] }));
    expect(p2.getCardsInZone("trash")).toEqual([enemy, ineligible]);
    expect(p1.getVisibleCard(source)?.effectiveAp).toBe(5);
    expect(p1.getVisibleCard(source)?.keywords).toContain("FirstStrike");
    expect(p1.getVisibleCard(source)?.keywords).not.toContain("Repair");
    expectSuccess(p1.passPhase());
    expectSuccess(p2.passActionStep());
    expectSuccess(p1.passActionStep());
    expect(p1.getVisibleCard(source)?.keywords).not.toContain("FirstStrike");
  });
});
