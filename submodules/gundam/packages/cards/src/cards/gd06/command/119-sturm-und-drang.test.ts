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
import {
  describeCommandLimits,
  describePilotCommand,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06SturmUndDrang119 } from "./119-sturm-und-drang.ts";

/** @behavioral-proof complete */
describe("Sturm und Drang (GD06-119)", () => {
  describeCommandLimits(gd06SturmUndDrang119, 5, 1, "action");
  describePilotCommand(gd06SturmUndDrang119, "Schwarz Bruder", 5, 1);
  describe("【Action】Choose 1 enemy Unit with 3 or less HP. Rest it.", () => {
    function setup(mf = true, legal = true) {
      const engine = GundamTestEngine.create(
        {
          hand: [gd06SturmUndDrang119],
          play: [createMockUnit({ traits: mf ? ["mf"] : [], hp: 3 }), createMockUnit({ hp: 3 })],
          resourceArea: [...activeResources(1), ...restedResources(4)],
        },
        {
          play: [createMockUnit({ hp: legal ? 3 : 5, traits: ["mf"] }), createMockUnit({ hp: 4 })],
        },
      );
      const p1 = engine.asPlayer(PLAYER_ONE),
        p2 = engine.asPlayer(PLAYER_TWO);
      const [host, other] = p1.getCardsInZone("battleArea");
      const [target, large] = p2.getCardsInZone("battleArea");
      expectSuccess(p1.passPhase());
      expectSuccess(p2.passActionStep());
      return {
        p1,
        p2,
        host: host!,
        other: other!,
        target: target!,
        large: large!,
        id: p1.getHand()[0]!,
      };
    }
    function rest() {
      const x = setup();
      expectSuccess(x.p1.playCommand(gd06SturmUndDrang119));
      expectSuccess(x.p1.resolveEffect({ targets: [x.target] }));
      expect(x.p2.isExhausted(x.target)).toBe(true);
      expect(x.p2.isExhausted(x.large)).toBe(false);
      expect(x.p1.getCardZone(x.id)).toBe(`trash:${PLAYER_ONE}`);
      const prompt = x.p1.getBoardView().pendingChoice;
      if (prompt?.kind !== "targetSelection") throw new Error("Missing self-pair choice");
      return { ...x, index: prompt.directiveIndex };
    }
    it("excludes HP four and friendly Units, then rests the HP three enemy", () => {
      const { p1, p2, target, large, host } = setup(false);
      expectSuccess(p1.playCommand(gd06SturmUndDrang119));
      expectFailure(p1.resolveEffect({ targets: [large] }), "ILLEGAL_TARGET");
      expectFailure(p1.resolveEffect({ targets: [host] }), "ILLEGAL_TARGET");
      expectSuccess(p1.resolveEffect({ targets: [target] }));
      expect(p2.isExhausted(target)).toBe(true);
      expect(p1.getBoardView().pendingChoice).toBeUndefined();
      expect(p1.getCardZone(gd06SturmUndDrang119)).toBe(`trash:${PLAYER_ONE}`);
    });
    it("cannot play when all enemies exceed three HP", () => {
      const { p1 } = setup(true, false);
      expectFailure(p1.playCommand(gd06SturmUndDrang119), "NO_LEGAL_TARGETS");
      expect(p1.getHand()).toHaveLength(1);
    });
    describe("After activating this card's 【Action】, you may pair this card from your trash with one of your (MF) Units.", () => {
      it("pairs the original card after it reaches trash", () => {
        const { p1, id, index, host } = rest();
        expectSuccess(p1.resolveEffect({ optionalAnswers: { [index]: true } }));
        expectSuccess(p1.resolveEffect({ targets: [host] }));
        expect(p1.getPilotId(host)).toBe(id);
        expect(p1.getCardZone(id)).toBe(`battleArea:${PLAYER_ONE}`);
      });
      it("keeps the card in trash when the player declines", () => {
        const { p1, id, index, host } = rest();
        expectSuccess(p1.resolveEffect({ optionalAnswers: { [index]: false } }));
        expect(p1.getPilotId(host)).toBeUndefined();
        expect(p1.getCardZone(id)).toBe(`trash:${PLAYER_ONE}`);
      });
      it("rejects an enemy MF and a friendly non-MF", () => {
        const { p1, host, target, other, index } = rest();
        expectSuccess(p1.resolveEffect({ optionalAnswers: { [index]: true } }));
        expectFailure(p1.resolveEffect({ targets: [target] }), "ILLEGAL_TARGET");
        expectFailure(p1.resolveEffect({ targets: [other] }), "ILLEGAL_TARGET");
        expectSuccess(p1.resolveEffect({ targets: [host] }));
      });
    });
  });
});
