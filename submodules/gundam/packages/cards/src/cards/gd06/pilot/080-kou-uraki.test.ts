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
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06KouUraki080 } from "./080-kou-uraki.ts";

/** @behavioral-proof complete */
describe("Kou Uraki (GD06-080)", () => {
  describePlayLimits(gd06KouUraki080, 4, 1);
  describePilotBurst(gd06KouUraki080);

  describe("【Activate･Action】【Once per Turn】If you have drawn with an effect during this turn, choose 1 of your Units. It recovers 2 HP.", () => {
    function setup() {
      const draw = createMockCommand({
        level: 0,
        cost: 0,
        effects: [
          {
            type: "command",
            activation: { timing: ["main"] },
            directives: [{ action: { action: "draw", count: 1 } }],
            sourceText: "Draw one.",
          },
        ],
      });
      const host = createMockUnit({ hp: 7 }),
        friend = createMockUnit({ hp: 6 });
      const game = GundamTestEngine.create(
        {
          play: [
            { card: host, damage: 3 },
            { card: friend, damage: 3 },
          ],
          hand: [gd06KouUraki080, draw],
          resourceArea: [...activeResources(1), ...restedResources(3)],
          deck: 7,
        },
        { play: [{ card: createMockUnit({ hp: 6 }), damage: 3 }], deck: 6 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO),
        pilot = p.getHand()[0]!;
      expectSuccess(p.assignPilot(gd06KouUraki080, host));
      expect(p.getPilotId(host)).toBe(pilot);
      expect(p.getCardZone(pilot)).toBe(`battleArea:${PLAYER_ONE}`);
      return { p, op, host, friend, pilot, draw, game };
    }
    function actionStep() {
      const x = setup();
      expectSuccess(x.p.playCommand(x.draw));
      expect(x.p.getHand()).toHaveLength(1);
      expectSuccess(x.p.passPhase());
      expectSuccess(x.op.passActionStep());
      return x;
    }
    it("recovers exactly two on a friendly Unit other than the paired Unit", () => {
      const { p, pilot, host, friend } = actionStep();
      expectSuccess(p.activateAbility(pilot, 0));
      expectSuccess(p.resolveEffect({ targets: [p.getCardsInZone("battleArea")[1]!] }));
      expect(p.getDamage(friend)).toBe(1);
      expect(p.getDamage(host)).toBe(3);
    });
    it("can recover the host once per turn and rejects an enemy", () => {
      const { p, op, pilot, host } = actionStep();
      expectSuccess(p.activateAbility(pilot, 0));
      expectFailure(
        p.resolveEffect({ targets: [op.getCardsInZone("battleArea")[0]!] }),
        "ILLEGAL_TARGET",
      );
      expectSuccess(p.resolveEffect({ targets: [p.getCardsInZone("battleArea")[0]!] }));
      expect(p.getDamage(host)).toBe(1);
      expectSuccess(op.passActionStep());
      expectFailure(p.activateAbility(pilot, 0), "ABILITY_LIMIT_REACHED");
    });
    it("requires a draw by effect", () => {
      const { p, op, pilot } = setup();
      expectSuccess(p.passPhase());
      expectSuccess(op.passActionStep());
      expectFailure(p.activateAbility(pilot, 0), "CONDITIONS_NOT_MET");
    });
    it("does not count the previous turn's effect draw or a normal turn draw", () => {
      const { p, op, draw, pilot, game } = setup();
      expectSuccess(p.playCommand(draw));
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      expectSuccess(p.passPhase());
      expectSuccess(op.passActionStep());
      expectFailure(p.activateAbility(pilot, 0), "CONDITIONS_NOT_MET");
    });
    it("cannot activate at Main timing even after drawing", () => {
      const { p, draw, pilot } = setup();
      expectSuccess(p.playCommand(draw));
      expectFailure(p.activateAbility(pilot, 0), "WRONG_PHASE");
    });
  });
});
