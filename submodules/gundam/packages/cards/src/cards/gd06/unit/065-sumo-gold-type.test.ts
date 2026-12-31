import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockCommand,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { expectBlockerAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { gd06SumoGoldType065 } from "./065-sumo-gold-type.ts";

/** @behavioral-proof complete */
describe("SUMO Gold Type (GD06-065)", () => {
  describePlayLimits(gd06SumoGoldType065, 6, 4);

  describe("<Blocker>", () => {
    it("redirects an attack only when active", () => expectBlockerAbility(gd06SumoGoldType065));
  });
  // The effect applies to all matches without a target prompt.
  describe("【Activate･Main】【Once per Turn】④：Set all your (Dianna Counter)/(Militia) Units with<Blocker> as active. They can't attack during this turn.", () => {
    function setup(count = 8) {
      const block = (trait: string) =>
        createMockUnit({ traits: [trait], keywordEffects: [{ keyword: "Blocker" }] });
      const militia = block("militia"),
        dianna = block("dianna counter"),
        other = block("other"),
        plain = createMockUnit({ traits: ["dianna counter"] }),
        enemy = block("militia");
      const game = GundamTestEngine.create(
        {
          play: [gd06SumoGoldType065, militia, dianna, other, plain].map((card) => ({
            card,
            exhausted: true,
          })),
          deck: 6,
          resourceArea: activeResources(count),
        },
        { play: [{ card: enemy, exhausted: true }], deck: 6 },
      );
      return {
        game,
        p: game.asPlayer(PLAYER_ONE),
        op: game.asPlayer(PLAYER_TWO),
        militia,
        dianna,
        other,
        plain,
        enemy,
      };
    }
    it("readies both traits, including the source, without making a selection", () => {
      const { p, militia, dianna } = setup();
      expectSuccess(p.activateAbility(gd06SumoGoldType065, 0));
      for (const unit of [gd06SumoGoldType065, militia, dianna]) {
        expect(p.isExhausted(unit)).toBe(false);
        expectFailure(p.enterBattle(unit, "direct"), "CANNOT_ATTACK");
      }
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.getCardsInZone("resourceArea").filter((id) => p.isExhausted(id))).toHaveLength(4);
    });
    it("ignores friendly Units without Blocker or a qualifying trait and all enemy Units", () => {
      const { p, op, other, plain, enemy } = setup();
      expectSuccess(p.activateAbility(gd06SumoGoldType065, 0));
      expect(p.isExhausted(plain)).toBe(true);
      expect(p.isExhausted(other)).toBe(true);
      expect(op.isExhausted(enemy)).toBe(true);
    });
    it("requires four active Resources to activate", () => {
      const { p } = setup(3);
      expectFailure(p.activateAbility(gd06SumoGoldType065, 0), "INSUFFICIENT_RESOURCES");
      expect(p.isExhausted(gd06SumoGoldType065)).toBe(true);
    });
    it("spends its use once per turn and permits attacks on the next friendly turn", () => {
      const { game, p, militia } = setup();
      expectSuccess(p.activateAbility(gd06SumoGoldType065, 0));
      expectFailure(p.activateAbility(gd06SumoGoldType065, 0), "ABILITY_LIMIT_REACHED");
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      expectSuccess(p.enterBattle(militia, "direct"));
    });
    it("cannot activate in the Action Step", () => {
      const { p, op } = setup();
      expectSuccess(p.passPhase());
      expectSuccess(op.passActionStep());
      expectFailure(p.activateAbility(gd06SumoGoldType065, 0), "WRONG_PHASE");
    });
    it("keeps the attack restriction after a readied Unit loses Blocker (Q525)", () => {
      const donor = createMockUnit({ traits: ["provider"] });
      const temporary = createMockUnit({
        traits: ["militia"],
        effects: [
          {
            type: "constant",
            activation: {
              conditions: [
                {
                  type: "unitCount",
                  owner: "friendly",
                  hasTrait: "provider",
                  comparison: "gte",
                  count: 1,
                },
              ],
            },
            directives: [
              {
                action: {
                  action: "grantKeyword",
                  keyword: "Blocker",
                  duration: "permanent",
                  target: { owner: "self", cardType: "unit" },
                },
              },
            ],
            sourceText: "While a provider is in play, this Unit gains <Blocker>.",
          },
        ],
      });
      const remove = createMockCommand({
        level: 0,
        cost: 0,
        effects: [
          {
            type: "command",
            activation: { timing: ["main"] },
            directives: [
              {
                action: {
                  action: "destroy",
                  target: { owner: "friendly", cardType: "unit", count: 1 },
                },
              },
            ],
            sourceText: "Destroy a friendly Unit.",
          },
        ],
      });
      const p = GundamTestEngine.create({
        play: [gd06SumoGoldType065, { card: temporary, exhausted: true }, donor],
        resourceArea: activeResources(4),
        hand: [remove],
      }).asPlayer(PLAYER_ONE);
      expect(p.getVisibleCard(temporary)?.keywords).toContain("Blocker");
      expectSuccess(p.activateAbility(gd06SumoGoldType065, 0));
      expect(p.isExhausted(temporary)).toBe(false);
      expectSuccess(p.playCommand(remove));
      expectSuccess(p.resolveEffect({ targets: [p.getCardsInZone("battleArea")[2]!] }));
      expect(p.getVisibleCard(temporary)?.keywords).toEqual([]);
      expectFailure(p.enterBattle(temporary, "direct"), "CANNOT_ATTACK");
    });
    it("deploys for four at level six", () => {
      const game = GundamTestEngine.create({
        hand: [gd06SumoGoldType065],
        resourceArea: [...activeResources(4), ...restedResources(2)],
      });
      const p = game.asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(gd06SumoGoldType065));
      expect(p.getCardZone(gd06SumoGoldType065)).toBe(`battleArea:${PLAYER_ONE}`);
    });
  });
});
