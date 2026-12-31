import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockBase,
  createMockCommand,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06ZzGundam033 } from "./033-zz-gundam.ts";

/** @behavioral-proof complete */
describe("ZZ Gundam (GD06-033)", () => {
  describePlayLimits(gd06ZzGundam033, 9, 8);
  describe("When your (AEUG) cards deal damage to enemy Units, increase the damage dealt by 1.", () => {
    it.each([
      ["aeug", 1, 3],
      ["aeug", 2, 4],
      ["gundam team", 1, 2],
    ] as const)("Q503 modifies a %s attack once per active copy (%i)", (trait, count, damage) => {
      const attacker = createMockUnit({ traits: [trait], ap: 2, hp: 6 });
      const game = GundamTestEngine.create(
        {
          play: [attacker, ...Array.from({ length: count }, () => gd06ZzGundam033)],
          trash: [gd06ZzGundam033],
        },
        { play: [{ card: createMockUnit({ traits: ["aeug"], ap: 2, hp: 7 }), exhausted: true }] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const id = p.getCardsInZone("battleArea")[0]!,
        foe = op.getCardsInZone("battleArea")[0]!;
      expect(p.getVisibleCard(id)?.effectiveAp).toBe(2);
      resolveUnitBattle(game, PLAYER_ONE, id, foe);
      expect(op.getDamage(foe)).toBe(damage);
      expect(p.getDamage(id)).toBe(2);
    });
    it("never increases damage to a Base", () => {
      const game = GundamTestEngine.create(
        { play: [gd06ZzGundam033] },
        { baseSection: [createMockBase({ hp: 9 })] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      restUnitsByAttackingDirectly(game, PLAYER_ONE, [p.getCardsInZone("battleArea")[0]!]);
      expect(op.getDamage(op.getCardsInZone("baseSection")[0]!)).toBe(7);
    });
    it.each(["aeug", "zeon"])("checks the trait of the %s Command, not its targets", (trait) => {
      const pulse = createMockCommand({
        traits: [trait],
        effects: [
          {
            type: "command",
            activation: { timing: ["main"] },
            directives: [
              {
                action: {
                  action: "dealDamageAll",
                  amount: 1,
                  target: { owner: "any", cardType: "unit", count: "all" },
                },
              },
            ],
            sourceText: "【Main】Deal 1 damage to all Units.",
          },
        ],
      });
      const game = GundamTestEngine.create(
        {
          hand: [pulse],
          play: [gd06ZzGundam033, createMockUnit({ traits: ["aeug"] })],
          resourceArea: activeResources(1),
        },
        { play: [createMockUnit({ traits: ["zeon"] }), createMockUnit({ traits: ["aeug"] })] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.playCommand(pulse));
      expect(p.getCardsInZone("battleArea").map((id) => p.getDamage(id))).toEqual([1, 1]);
      expect(op.getCardsInZone("battleArea").map((id) => op.getDamage(id))).toEqual(
        trait === "aeug" ? [2, 2] : [1, 1],
      );
    });
  });
  describe("【Deploy】Deal 2 damage to all enemy Units.", () => {
    it("Q504 increases each instance of its own Deploy damage from 2 to 3", () => {
      const game = GundamTestEngine.create(
        {
          hand: [gd06ZzGundam033],
          resourceArea: [...activeResources(8), ...restedResources(1)],
          play: [createMockUnit({ hp: 5 })],
        },
        {
          play: [
            createMockUnit({ hp: 3 }),
            createMockUnit({ hp: 4 }),
            { card: createMockUnit({ hp: 6 }), exhausted: true },
          ],
          baseSection: [createMockBase({ hp: 6 })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = op.getCardsInZone("battleArea");
      expectSuccess(p.deployUnit(gd06ZzGundam033));
      expect(op.getCardsInZone("trash")).toEqual([ids[0]]);
      expect(op.getCardsInZone("battleArea")).toEqual(ids.slice(1));
      expect(ids.slice(1).map((id) => op.getDamage(id))).toEqual([3, 3]);
      expect(p.getCardsInZone("battleArea").map((id) => p.getDamage(id))).toEqual([0, 0]);
      expect(op.getDamage(op.getCardsInZone("baseSection")[0]!)).toBe(0);
    });
  });
});
