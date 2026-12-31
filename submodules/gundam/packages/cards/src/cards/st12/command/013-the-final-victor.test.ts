import { describe, expect, it } from "vite-plus/test";
import {
  activeResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
} from "@tcg/gundam-engine";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st12TheFinalVictor013 } from "./013-the-final-victor.ts";

/** @behavioral-proof complete */
describe("The Final Victor (ST12-013)", () => {
  describeCommandLimits(st12TheFinalVictor013, 6, 2, "main");
  it("chooses the attacking Unit first and gives the opponent the defending choice under CR 5-22-4", () => {
    const attacker = createMockUnit({
      ap: 4,
      hp: 3,
      keywordEffects: [{ keyword: "FirstStrike" }],
      effects: [
        {
          type: "triggered",
          activation: { timing: ["attack"] },
          directives: [{ action: { action: "draw", count: 1 } }],
          sourceText: "【Attack】Draw 1.",
        },
      ],
    });
    const engine = GundamTestEngine.create(
      {
        hand: [st12TheFinalVictor013],
        deck: [createMockUnit()],
        resourceArea: activeResources(6),
        play: [attacker, createMockUnit()],
      },
      { play: [createMockUnit({ ap: 1, hp: 6 }), createMockUnit({ ap: 3, hp: 4 })] },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    const p2 = engine.asPlayer(PLAYER_TWO);
    const allies = p1.getCardsInZone("battleArea");
    const enemies = p2.getCardsInZone("battleArea");
    expectSuccess(p1.playCommand(st12TheFinalVictor013));
    expect(p1.getBoardView().pendingChoice).toMatchObject({
      kind: "targetSelection",
      legalTargetIds: allies,
    });
    expectSuccess(p1.resolveEffect({ targets: [allies[0]!] }));
    expect(p2.getBoardView().pendingChoice).toMatchObject({
      kind: "targetSelection",
      legalTargetIds: enemies,
    });
    expectFailure(p1.resolveEffect({ targets: [enemies[0]!] }));
    expectSuccess(p2.resolveEffect({ targets: [enemies[1]!] }));
    expect(p2.getCardsInZone("trash")).toEqual([enemies[1]]);
    expect(p1.getDamage(allies[0]!)).toBe(0);
    expect(p1.isExhausted(allies[0]!)).toBe(false);
    expect(p1.getHand()).toHaveLength(0);
    expect(p1.getCardsInZone("trash")).toHaveLength(1);
    expect(p1.getBoardView().pendingChoice).toBeUndefined();
  });

  it("deals only one damage to the chosen enemy with its Burst", () => {
    const engine = GundamTestEngine.create(
      { play: [createMockUnit({ ap: 2, hp: 4 })] },
      { shieldArea: [st12TheFinalVictor013] },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    const p2 = engine.asPlayer(PLAYER_TWO);
    const target = p1.getCardsInZone("battleArea")[0]!;
    restUnitsByAttackingDirectly(engine, PLAYER_ONE, [target]);
    expectSuccess(p2.resolveEffect({ optionalAnswers: { [-1]: true } }));
    expectSuccess(p2.resolveEffect({ targets: [target] }));
    expect(p1.getDamage(target)).toBe(1);
  });
});
