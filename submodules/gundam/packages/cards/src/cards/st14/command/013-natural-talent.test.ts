import { describe, expect, it } from "vite-plus/test";
import {
  activeResources,
  createMockUnit,
  expectFailure,
  expectSuccess,
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
} from "@tcg/gundam-engine";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st14NaturalTalent013 } from "./013-natural-talent.ts";

/** @behavioral-proof complete */
describe("Natural Talent (ST14-013)", () => {
  describeCommandLimits(st14NaturalTalent013, 4, 2, "both");
  it("chooses one or two enemies at 3 HP or less to rest during Main", () => {
    const engine = GundamTestEngine.create(
      { hand: [st14NaturalTalent013], resourceArea: activeResources(4) },
      { play: [createMockUnit({ hp: 2 }), createMockUnit({ hp: 3 }), createMockUnit({ hp: 4 })] },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    const p2 = engine.asPlayer(PLAYER_TWO);
    const enemies = p2.getCardsInZone("battleArea");
    expectSuccess(p1.playCommand(st14NaturalTalent013));
    expect(p1.getBoardView().pendingChoice).toMatchObject({ kind: "chooseOne" });
    expectSuccess(p1.resolveEffect({ chooseOneAnswers: { 0: 0 } }));
    expect(p1.getBoardView().pendingChoice).toMatchObject({
      kind: "targetSelection",
      legalTargetIds: enemies.slice(0, 2),
      minTargets: 1,
      maxTargets: 2,
    });
    expectSuccess(p1.resolveEffect({ targets: enemies.slice(0, 2) }));
    expect(enemies.map((id) => p2.isExhausted(id))).toEqual([true, true, false]);
  });

  it("offers only the AP penalty when no enemy has 3 HP or less in an Action step", () => {
    const engine = GundamTestEngine.create(
      { hand: [st14NaturalTalent013], resourceArea: activeResources(4) },
      { play: [createMockUnit({ ap: 5, hp: 4 })] },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    const p2 = engine.asPlayer(PLAYER_TWO);
    const target = p2.getCardsInZone("battleArea")[0]!;
    expectSuccess(p1.passPhase());
    expectSuccess(p2.passActionStep());
    expectSuccess(p1.playCommand(st14NaturalTalent013));
    expect(p1.getBoardView().pendingChoice).toMatchObject({
      kind: "chooseOne",
      options: [{ index: 1 }],
    });
    expectFailure(p1.resolveEffect({ chooseOneAnswers: { 0: 0 } }), "NO_LEGAL_TARGETS");
    expectSuccess(p1.resolveEffect({ chooseOneAnswers: { 0: 1 } }));
    expectSuccess(p1.resolveEffect({ targets: [target] }));
    expect(p2.getVisibleCard(target)?.effectiveAp).toBe(2);
    expect(p2.isExhausted(target)).toBe(false);
  });

  it("uses the AP penalty directly when the Shield Burst is accepted", () => {
    const engine = GundamTestEngine.create(
      { play: [createMockUnit({ ap: 5, hp: 4 })] },
      { shieldArea: [st14NaturalTalent013] },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    const p2 = engine.asPlayer(PLAYER_TWO);
    const target = p1.getCardsInZone("battleArea")[0]!;
    restUnitsByAttackingDirectly(engine, PLAYER_ONE, [target]);
    expectSuccess(p2.resolveEffect({ optionalAnswers: { [-1]: true } }));
    expect(p2.getBoardView().pendingChoice).toMatchObject({
      kind: "targetSelection",
      legalTargetIds: [target],
    });
    expectSuccess(p2.resolveEffect({ targets: [target] }));
    expect(p1.getVisibleCard(target)?.effectiveAp).toBe(2);
  });
});
