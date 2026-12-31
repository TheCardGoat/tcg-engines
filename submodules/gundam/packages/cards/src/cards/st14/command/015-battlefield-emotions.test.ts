import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st14BattlefieldEmotions015 } from "./015-battlefield-emotions.ts";

/** @behavioral-proof complete */
describe("Battlefield Emotions (ST14-015)", () => {
  describeCommandLimits(st14BattlefieldEmotions015, 4, 4, "main");
  describe("【Burst】Place 1 EX Resource.", () => {
    function reveal(accept: boolean) {
      const attacker = createMockUnit({ ap: 1 });
      const engine = GundamTestEngine.create(
        { play: [attacker] },
        { shieldArea: [st14BattlefieldEmotions015] },
      );
      const p = engine.asPlayer(PLAYER_TWO),
        op = engine.asPlayer(PLAYER_ONE);
      expectSuccess(op.enterBattle(attacker, "direct"));
      expectSuccess(p.passBlock());
      expectSuccess(p.passBattleAction());
      expectSuccess(op.passBattleAction());
      const burst = p.getBoardView().pendingChoice;
      if (burst?.kind !== "optional") throw new Error("Missing Burst decision");
      expectSuccess(p.resolveEffect({ optionalAnswers: { [burst.directiveIndex]: accept } }));
      expect(p.getCardZone(burst.sourceCardId)).toBe(`trash:${PLAYER_TWO}`);
      return p;
    }
    it("places one active EX Resource on acceptance", () => {
      const p = reveal(true);
      expect(p.getResourceCount()).toBe(1);
      expect(p.isExhausted(p.getCardsInZone("resourceArea")[0]!)).toBe(false);
    });
    it("allows the owner to decline", () => expect(reveal(false).getResourceCount()).toBe(0));
  });
  describe("【Main】Place 1 rested Resource. Then, if you have not set one of your Resources as active with an effect this turn, choose a number of your Resources equal to the number of enemy players. Set them as active.", () => {
    function setup() {
      const game = GundamTestEngine.create(
        {
          hand: [st14BattlefieldEmotions015, st14BattlefieldEmotions015],
          resourceArea: activeResources(8),
          resourceDeck: 3,
          deck: 6,
        },
        { resourceArea: restedResources(1), deck: 6 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const [first, second] = p.getHand();
      expectSuccess(p.playCommand(first!));
      expect(p.getResourceCount()).toBe(9);
      const ids = p.getCardsInZone("resourceArea");
      expect(p.isExhausted(ids[8]!)).toBe(true);
      return { p, op, ids, first: first!, second: second!, game };
    }
    it("offers the newly placed Resource and readies one in a two-player game", () => {
      const { p, ids, first } = setup();
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        minTargets: 1,
        maxTargets: 1,
        legalTargetIds: ids,
      });
      expectSuccess(p.resolveEffect({ targets: [ids[8]!] }));
      expect(p.isExhausted(ids[8]!)).toBe(false);
      expect(ids.filter((id) => p.isExhausted(id))).toHaveLength(4);
      expect(p.getCardZone(first)).toBe(`trash:${PLAYER_ONE}`);
    });
    it("rejects an opposing Resource and accepts a previously paid Resource", () => {
      const { p, op, ids } = setup();
      expectFailure(
        p.resolveEffect({ targets: [op.getCardsInZone("resourceArea")[0]!] }),
        "ILLEGAL_TARGET",
      );
      expectSuccess(p.resolveEffect({ targets: [ids[0]!] }));
      expect(p.isExhausted(ids[0]!)).toBe(false);
    });
    it("still places a rested Resource after another effect readied one this turn", () => {
      const { p, ids, second } = setup();
      expectSuccess(p.resolveEffect({ targets: [ids[8]!] }));
      expectSuccess(p.playCommand(second));
      expect(p.getResourceCount()).toBe(10);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.isExhausted(p.getCardsInZone("resourceArea")[9]!)).toBe(true);
    });
    it("does not count choosing an already active Resource as readying it", () => {
      const { p, ids, second } = setup();
      expect(p.isExhausted(ids[7]!)).toBe(false);
      expectSuccess(p.resolveEffect({ targets: [ids[7]!] }));
      expectSuccess(p.playCommand(second));
      expect(p.getBoardView().pendingChoice).toMatchObject({ kind: "targetSelection" });
      expectSuccess(p.resolveEffect({ targets: [ids[8]!] }));
    });
    it("resets the limit before the next friendly turn", () => {
      const { p, ids, second, game } = setup();
      expectSuccess(p.resolveEffect({ targets: [ids[8]!] }));
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      expectSuccess(p.playCommand(second));
      expect(p.getBoardView().pendingChoice).toMatchObject({ kind: "targetSelection" });
      expectSuccess(p.resolveEffect({ targets: [ids[0]!] }));
    });
  });
});
