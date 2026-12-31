import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockBase,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06WingGundamZeroEw073 } from "./073-wing-gundam-zero-ew.ts";

/** @behavioral-proof complete */
describe("Wing Gundam Zero (EW) (GD06-073)", () => {
  describePlayLimits(gd06WingGundamZeroEw073, 4, 2);
  describe("【During Pair】【Once per Turn】When this Unit destroys an enemy shield area card with battle damage, choose 1 enemy Unit that is Lv.3 or lower. Rest it.", () => {
    it.each(["base", "shield", "survives", "unpaired"] as const)(
      "Q531 needs a Pair and battle destruction of a Base or Shield (%s)",
      (mode) => {
        const pilot = createMockPilot({ name: "Not a Link", level: 1, cost: 0, apBonus: 0 });
        const game = GundamTestEngine.create(
          {
            play: [gd06WingGundamZeroEw073, createMockUnit({ level: 2 })],
            hand: [pilot],
            resourceArea: activeResources(1),
          },
          {
            play: [2, 3, 4].map((level) => createMockUnit({ level })),
            baseSection:
              mode === "base" || mode === "survives"
                ? [createMockBase({ hp: mode === "base" ? 4 : 6 })]
                : [],
            shieldArea: [createMockUnit(), createMockUnit()],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = p.getCardsInZone("battleArea"),
          targets = op.getCardsInZone("battleArea");
        if (mode !== "unpaired") expectSuccess(p.assignPilot(pilot, gd06WingGundamZeroEw073));
        restUnitsByAttackingDirectly(game, PLAYER_ONE, [ids[0]!]);
        if (mode === "base" || mode === "shield") {
          chooseSingleTarget(p, op, targets.slice(0, 2), targets[1]!, [ids[1]!, targets[2]!]);
          expect(targets.map((id) => op.isExhausted(id))).toEqual([false, true, false]);
        } else expect(p.getBoardView().pendingChoice).toBeFalsy();
      },
    );
    it("a Shield destroyed by Breach effect damage is not a battle-damage kill", () => {
      const pilot = createMockPilot({
        name: "Not a Link",
        level: 1,
        cost: 0,
        effects: [
          {
            type: "constant",
            activation: {},
            directives: [
              {
                action: {
                  action: "grantKeyword",
                  keyword: "Breach",
                  keywordValue: 2,
                  duration: "permanent",
                  target: { owner: "self", cardType: "unit" },
                },
              },
            ],
            sourceText: "This Unit gains <Breach 2>.",
          },
        ],
      });
      const game = GundamTestEngine.create(
        {
          play: [gd06WingGundamZeroEw073],
          hand: [pilot],
          resourceArea: activeResources(1),
        },
        {
          play: [
            { card: createMockUnit({ hp: 1, ap: 0 }), exhausted: true },
            createMockUnit({ level: 3 }),
          ],
          shieldArea: [createMockUnit(), createMockUnit()],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.assignPilot(pilot, gd06WingGundamZeroEw073));
      resolveUnitBattle(
        game,
        PLAYER_ONE,
        p.getCardsInZone("battleArea")[0]!,
        op.getCardsInZone("battleArea")[0]!,
      );
      expect(op.shieldCount()).toBe(1);
      expect(p.getBoardView().pendingChoice).toBeFalsy();
    });
  });
});
