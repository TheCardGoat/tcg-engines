import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockBase,
  createMockPilot,
  activeResources,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06HammaHamma020 } from "./020-hamma-hamma.ts";

/** @behavioral-proof complete */
describe("Hamma-Hamma (GD06-020)", () => {
  describePlayLimits(gd06HammaHamma020, 3, 3);
  describe("During your turn, when one of your (Neo Zeon) Units destroys an enemy card with damage, this Unit recovers 1 HP.", () => {
    it.each(["unit", "trade", "base", "shield", "suppression", "nonlethal", "other"] as const)(
      "Q496 heals 1 from an enemy card destroyed by friendly Neo Zeon damage on your turn (%s)",
      (mode) => {
        const ally = createMockUnit({
          traits: mode === "other" ? ["zeon"] : ["neo zeon"],
          ap: 3,
          hp: 3,
          keywordEffects: mode === "suppression" ? [{ keyword: "Suppression" }] : [],
        });
        const game = GundamTestEngine.create(
          {
            play: [{ card: gd06HammaHamma020, damage: 2 }, ally],
          },
          {
            play: [
              {
                card: createMockUnit({
                  ap: mode === "trade" ? 3 : 1,
                  hp: mode === "nonlethal" ? 4 : 3,
                }),
                exhausted: true,
              },
            ],
            baseSection: mode === "base" ? [createMockBase({ hp: 3 })] : [],
            shieldArea: [createMockUnit(), createMockUnit(), createMockUnit()],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const id = p.getCardsInZone("battleArea")[1]!;
        if (["base", "shield", "suppression"].includes(mode))
          restUnitsByAttackingDirectly(game, PLAYER_ONE, [id]);
        else resolveUnitBattle(game, PLAYER_ONE, id, op.getCardsInZone("battleArea")[0]!);
        expect(p.getBoardView().pendingChoice).toBeFalsy();
        expect(p.getDamage(gd06HammaHamma020)).toBe(
          mode === "other" || mode === "nonlethal" ? 2 : 1,
        );
        if (mode === "suppression") expect(op.shieldCount()).toBe(1);
      },
    );
    it.each(["unit", "base", "shield", "destroy", "destroyBase", "friendly", "multiple"] as const)(
      "Q497 counts lethal effect damage, not direct destruction or friendly fire (%s)",
      (mode) => {
        const card = () => createMockUnit({ hp: 1, ap: 0 });
        const source = createMockUnit({
          traits: ["neo zeon"],
          effects: [
            {
              type: "activated",
              activation: { timing: ["activate:main"] },
              directives: [
                {
                  action:
                    mode === "destroy" || mode === "destroyBase"
                      ? {
                          action: "destroy",
                          target: {
                            owner: "opponent",
                            cardType: mode === "destroyBase" ? "base" : "unit",
                            count: "all",
                          },
                        }
                      : mode === "shield" || mode === "base"
                        ? { action: "dealDamageToFirstOpponentShield", amount: 2 }
                        : {
                            action: "dealDamageAll",
                            amount: 1,
                            target: {
                              owner: mode === "friendly" ? "friendly" : "opponent",
                              cardType: "unit",
                              count: "all",
                              excludeSource: true,
                              attributeFilters: [{ attribute: "ap", comparison: "eq", value: 0 }],
                            },
                          },
                },
              ],
              sourceText: "【Activate·Main】Test destruction source.",
            },
          ],
        });
        const game = GundamTestEngine.create(
          {
            play: [{ card: gd06HammaHamma020, damage: 3 }, source, card()],
          },
          {
            play: mode === "multiple" ? [card(), card()] : [card()],
            baseSection:
              mode === "base" || mode === "destroyBase" ? [createMockBase({ hp: 2 })] : [],
            shieldArea: [card()],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        expectSuccess(p.activateAbility(source, 0));
        expect(p.getBoardView().pendingChoice).toBeFalsy();
        expect(p.getDamage(gd06HammaHamma020)).toBe(
          mode === "destroy" || mode === "destroyBase" || mode === "friendly" ? 3 : 2,
        );
        if (mode === "destroyBase" || mode === "base")
          expect(op.getCardsInZone("baseSection")).toHaveLength(0);
        if (mode === "multiple") expect(op.getCardsInZone("battleArea")).toHaveLength(0);
      },
    );
    it("Q497 treats a paired Pilot's lethal hit on a Base as damage from its Neo Zeon Unit", () => {
      const pilot = createMockPilot({
        level: 1,
        cost: 0,
        effects: [
          {
            type: "activated",
            activation: { timing: ["activate:main"] },
            directives: [{ action: { action: "dealDamageToFirstOpponentShield", amount: 2 } }],
            sourceText: "【Activate·Main】Deal 2 damage to the first card in an enemy shield area.",
          },
        ],
      });
      const source = createMockUnit({ traits: ["neo zeon"] });
      const game = GundamTestEngine.create(
        {
          hand: [pilot],
          resourceArea: activeResources(1),
          play: [{ card: gd06HammaHamma020, damage: 2 }, source],
        },
        { baseSection: [createMockBase({ hp: 2 })] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.assignPilot(pilot, source));
      expectSuccess(p.activateAbility(pilot, 0));
      expect(op.getCardsInZone("baseSection")).toHaveLength(0);
      expect(p.getDamage(gd06HammaHamma020)).toBe(1);
    });
    it("does not recover on the opponent's turn when a friendly Marine destroys the attacker", () => {
      const game = GundamTestEngine.create(
        {
          play: [
            { card: gd06HammaHamma020, damage: 2 },
            {
              card: createMockUnit({ traits: ["neo zeon", "marine"], ap: 4, hp: 5 }),
              exhausted: true,
            },
          ],
        },
        { play: [createMockUnit({ hp: 2, ap: 1 })] },
        { initialActivePlayer: PLAYER_TWO },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      resolveUnitBattle(
        game,
        PLAYER_TWO,
        op.getCardsInZone("battleArea")[0]!,
        p.getCardsInZone("battleArea")[1]!,
      );
      expect(p.getDamage(gd06HammaHamma020)).toBe(2);
    });
  });
});
