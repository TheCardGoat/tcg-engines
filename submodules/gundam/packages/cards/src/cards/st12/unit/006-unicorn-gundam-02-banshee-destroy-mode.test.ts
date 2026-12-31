import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st12UnicornGundam02BansheeDestroyMode006 } from "./006-unicorn-gundam-02-banshee-destroy-mode.ts";

/** @behavioral-proof complete */
describe("Unicorn Gundam 02 Banshee (Destroy Mode) (ST12-006)", () => {
  describePlayLimits(st12UnicornGundam02BansheeDestroyMode006, 6, 5);
  function setup(count = 8, paired = true) {
    const pilot = createMockPilot({ apBonus: 0, hpBonus: 0, cost: 0, level: 0 });
    const defender = createMockUnit({ ap: 5, hp: 5 });
    const game = GundamTestEngine.create(
      {
        play: [st12UnicornGundam02BansheeDestroyMode006],
        hand: [pilot],
        deck: 6,
        trash: Array.from({ length: count }, (_, i) =>
          i % 2 === 0 ? createMockPilot() : createMockUnit(),
        ),
      },
      {
        play: [{ card: defender, exhausted: true }],
        shieldArea: [createMockUnit(), createMockUnit(), createMockUnit()],
        trash: [createMockUnit()],
        deck: 6,
      },
    );
    const p = game.asPlayer(PLAYER_ONE),
      op = game.asPlayer(PLAYER_TWO);
    const id = p.getCardsInZone("battleArea")[0]!,
      foe = op.getCardsInZone("battleArea")[0]!,
      trash = p.getCardsInZone("trash");
    if (paired) expectSuccess(p.assignPilot(pilot, st12UnicornGundam02BansheeDestroyMode006));
    function start(target: string) {
      expectSuccess(p.enterBattle(id, target));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
    }
    function pay(index: number, targets: string[]) {
      expectSuccess(p.activateAbility(id, index, { targets }));
      for (const token of targets) expect(p.getCardZone(token)).toBe("removalArea");
    }
    return { p, op, id, foe, trash, game, start, pay };
  }
  describe("【During Pair】【Activate･Main】Exile 4 cards in your trash from the game：This Unit gains <First Strike> during this turn.", () => {
    it("Q440 exiles four chosen cards on each activation and gains First Strike only once", () => {
      const { p, op, id, foe, trash, pay, start } = setup();
      expectFailure(p.activateAbility(id, 0, { targets: trash.slice(0, 3) }), "WRONG_TARGET_COUNT");
      expectFailure(
        p.activateAbility(id, 0, {
          targets: [...trash.slice(0, 3), op.getCardsInZone("trash")[0]!],
        }),
        "WRONG_TARGET_COUNT",
      );
      expectFailure(
        p.activateAbility(id, 0, { targets: [...trash.slice(0, 3), trash[0]!] }),
        "DUPLICATE_TARGETS",
      );
      expect(p.getCardsInZone("trash")).toEqual(trash);
      pay(0, trash.slice(2, 6));
      const remaining = [...trash.slice(0, 2), ...trash.slice(6)];
      expect(p.getCardsInZone("trash")).toEqual(remaining);
      pay(0, remaining);
      expect(p.getVisibleCard(id)?.keywords?.filter((k) => k === "FirstStrike")).toHaveLength(1);
      start(foe);
      expectSuccess(p.passBattleAction());
      expect(op.getCardZone(foe)).toBe(`trash:${PLAYER_TWO}`);
      expect(p.getCardZone(id)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(p.getDamage(id)).toBe(0);
    });
    it("expires at the end of the turn", () => {
      const { p, id, trash, game, pay } = setup();
      pay(0, trash.slice(0, 4));
      expect(p.getVisibleCard(id)?.keywords).toContain("FirstStrike");
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expect(p.getVisibleCard(id)?.keywords).not.toContain("FirstStrike");
    });
    it("requires a pair, four cards and Main timing", () => {
      const unpaired = setup(4, false);
      expectFailure(
        unpaired.p.activateAbility(unpaired.id, 0, { targets: unpaired.trash }),
        "CONDITIONS_NOT_MET",
      );
      expect(unpaired.p.getCardsInZone("trash")).toEqual(unpaired.trash);
      const short = setup(3);
      expectFailure(
        short.p.activateAbility(short.id, 0, { targets: short.trash }),
        "COST_NOT_PAYABLE",
      );
      expect(short.p.getCardsInZone("trash")).toEqual(short.trash);
      const action = setup(4);
      action.start(action.foe);
      expectFailure(
        action.p.activateAbility(action.id, 0, { targets: action.trash }),
        "WRONG_PHASE",
      );
    });
  });
  describe("(While this Unit is attacking, it deals damage before the enemy Unit.)", () => {
    it("Q441 can pay twice while unpaired and still damages only two Shields", () => {
      const { p, op, id, trash, pay, start } = setup(8, false);
      expectFailure(p.activateAbility(id, 1, { targets: trash.slice(0, 4) }), "WRONG_PHASE");
      start("direct");
      pay(1, trash.slice(0, 4));
      expectSuccess(op.passBattleAction());
      pay(1, trash.slice(4));
      expect(p.getVisibleCard(id)?.keywords?.filter((k) => k === "Suppression")).toHaveLength(1);
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(op.shieldCount()).toBe(1);
      expect(p.getCardsInZone("trash")).toHaveLength(0);
      expect(p.getVisibleCard(id)?.keywords).not.toContain("Suppression");
    });
    it("cannot gain Suppression with three cards in trash", () => {
      const { p, op, id, trash, start } = setup(3, false);
      start("direct");
      expectFailure(p.activateAbility(id, 1, { targets: trash }), "COST_NOT_PAYABLE");
      expect(p.getCardsInZone("trash")).toEqual(trash);
      expectSuccess(p.passBattleAction());
      expect(op.shieldCount()).toBe(2);
    });
  });
});
