import { describe, expect, it } from "vite-plus/test";
import {
  activeResources,
  createMockCommand,
  createMockPilot,
  createMockUnit,
  expectFailure,
  expectSuccess,
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
} from "@tcg/gundam-engine";
import { gd02AwakenedPower110 } from "../../gd02/command/110-awakened-power.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06LegendGundam050 } from "./050-legend-gundam.ts";

/** @behavioral-proof complete */
describe("Legend Gundam (GD06-050)", () => {
  describePlayLimits(gd06LegendGundam050, 6, 5);
  function enemies() {
    return [
      createMockUnit({ level: 2 }),
      createMockUnit({ level: 3 }),
      createMockUnit({ level: 4 }),
    ];
  }
  function setupTrash(zaft: boolean, link: boolean) {
    const pilot = createMockPilot({ traits: link ? ["zaft"] : [], cost: 0, level: 0 });
    const ally = createMockUnit({ traits: zaft ? ["zaft"] : [], linkCondition: "(ZAFT) Trait" });
    const exact = createMockCommand({
      level: 0,
      cost: 0,
      effects: [
        {
          type: "command",
          activation: { timing: ["main"] },
          sourceText: "Choose 1 Unit in your trash with Lv.3 and cost 2. Add it to your hand.",
          directives: [
            {
              action: {
                action: "addFromTrash",
                target: {
                  owner: "friendly",
                  cardType: "unit",
                  zone: "trash",
                  count: 1,
                  attributeFilters: [
                    { attribute: "level", comparison: "eq", value: 3 },
                    { attribute: "cost", comparison: "eq", value: 2 },
                  ],
                },
              },
            },
          ],
        },
      ],
    });
    const engine = GundamTestEngine.create(
      {
        play: [ally],
        hand: [pilot, gd02AwakenedPower110, exact],
        trash: [gd06LegendGundam050],
        resourceArea: activeResources(6),
      },
      { play: enemies() },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    const p2 = engine.asPlayer(PLAYER_TWO);
    const target = p1.getCardsInZone("trash")[0]!;
    expectSuccess(p1.assignPilot(pilot, p1.getCardsInZone("battleArea")[0]!));
    return { p1, p2, target, exact };
  }
  it("is exactly Lv.3 and cost 2 in trash, without carrying the discounts back to hand", () => {
    // Awakened Power accepts every level up to 5. This check also catches a smaller discount.
    const { p1, target, exact } = setupTrash(true, true);
    expectSuccess(p1.playCommand(exact, { targets: [target] }));
    expect(p1.getHand()).toContain(target);
    expectSuccess(p1.deployUnit(target));
    expect(p1.getCardsInZone("resourceArea").filter((id) => p1.isExhausted(id))).toHaveLength(5);
  });
  it("counts a ZAFT Link Unit for both trash discounts and destroys two enemies instead of one", () => {
    const { p1, p2, target } = setupTrash(true, true);
    const eligible = p2.getCardsInZone("battleArea").slice(0, 2);
    expectSuccess(p1.playCommand(gd02AwakenedPower110));
    expect(p1.getBoardView().pendingChoice).toMatchObject({
      kind: "targetSelection",
      legalTargetIds: [target],
    });
    expectSuccess(p1.resolveEffect({ targets: [target] }));
    expect(p1.getCardsInZone("battleArea")).toContain(target);
    expect(p1.getCardsInZone("resourceArea").filter((id) => p1.isExhausted(id))).toHaveLength(4);
    expect(p1.getBoardView().pendingChoice).toMatchObject({
      kind: "targetSelection",
      legalTargetIds: eligible,
      minTargets: 1,
      maxTargets: 2,
    });
    expectSuccess(p1.resolveEffect({ targets: eligible }));
    expect(p2.getCardsInZone("battleArea")).toHaveLength(1);
    expect(p2.getCardsInZone("trash")).toHaveLength(2);
    expect(p1.getBoardView().pendingChoice).toBeUndefined();
  });

  it("requires the friendly Unit itself to have ZAFT and be linked", () => {
    for (const { p1, target } of [setupTrash(false, true), setupTrash(true, false)]) {
      expectFailure(p1.playCommand(gd02AwakenedPower110), "NO_LEGAL_TARGETS");
      expect(p1.getCardsInZone("trash")).toContain(target);
    }
  });

  it("destroys exactly one level 3 or lower enemy after deployment from hand", () => {
    const engine = GundamTestEngine.create(
      { hand: [gd06LegendGundam050], resourceArea: activeResources(6) },
      { play: enemies() },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    const p2 = engine.asPlayer(PLAYER_TWO);
    const eligible = p2.getCardsInZone("battleArea").slice(0, 2);
    expectSuccess(p1.deployUnit(gd06LegendGundam050));
    expect(p1.getBoardView().pendingChoice).toMatchObject({
      kind: "targetSelection",
      legalTargetIds: eligible,
      minTargets: 1,
      maxTargets: 1,
    });
    expectSuccess(p1.resolveEffect({ targets: [eligible[1]!] }));
    expect(p2.getCardsInZone("trash")).toEqual([eligible[1]]);
  });
});
