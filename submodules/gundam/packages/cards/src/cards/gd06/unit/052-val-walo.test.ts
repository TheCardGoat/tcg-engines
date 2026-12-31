import { visibleNumbers } from "../../../test-helpers/visible-zone-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06ValWalo052 } from "./052-val-walo.ts";

/** @behavioral-proof complete */
describe("Val Walo (GD06-052)", () => {
  describePlayLimits(gd06ValWalo052, 5, 4);
  describe("While there are 5 or more (Zeon) Unit cards in your trash, this Unit gains<High-Maneuver>.", () => {
    function battle(count: number) {
      const blocker = createMockUnit({ keywordEffects: [{ keyword: "Blocker" }], hp: 5 });
      const game = GundamTestEngine.create(
        {
          play: [gd06ValWalo052],
          trash: [
            ...Array.from({ length: count }, () => createMockUnit({ traits: ["zeon"] })),
            createMockUnit({ traits: ["neo zeon"] }),
            createMockPilot({ traits: ["zeon"] }),
          ],
        },
        {
          play: [blocker],
          shieldArea: [createMockUnit()],
          trash: [createMockUnit({ traits: ["zeon"] })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.enterBattle(gd06ValWalo052, "direct"));
      return { p, op, id: op.getCardsInZone("battleArea")[0]! };
    }
    it.each([5, 6])("cannot be blocked with %i friendly Zeon Units in trash", (count) => {
      const { op, id } = battle(count);
      expectFailure(op.declareBlock(id), "CANNOT_BLOCK_HIGH_MANEUVER");
      expect(op.isExhausted(id)).toBe(false);
    });
    it("counts neither Zeon Pilots, Neo Zeon, nor an opposing Zeon Unit", () => {
      const { op, id } = battle(4);
      expectSuccess(op.declareBlock(id));
      expect(op.isExhausted(id)).toBe(true);
    });
  });
  describe("(This Unit can't be blocked.)", () => {
    function deploy(type: "unit" | "pilot" | "wrong", enemy = true) {
      const top =
        type === "pilot"
          ? createMockPilot({ traits: ["zeon"] })
          : createMockUnit({ traits: [type === "unit" ? "zeon" : "neo zeon"] });
      const game = GundamTestEngine.create(
        {
          hand: [gd06ValWalo052],
          resourceArea: [...activeResources(4), ...restedResources(1)],
          deck: [createMockUnit(), createMockUnit({ traits: ["zeon"] }), top],
          trash: Array.from({ length: 4 }, () => createMockUnit({ traits: ["zeon"] })),
        },
        { play: enemy ? [3, 4, 5].map((ap) => createMockUnit({ ap, hp: 3 })) : [] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const trash = visibleNumbers(p, "trash");
      expectSuccess(p.deployUnit(gd06ValWalo052));
      expect(p.deckCount()).toBe(2);
      expect(visibleNumbers(p, "trash")).toEqual([...trash, top.cardNumber]);
      const id = p.getCardsInZone("battleArea")[0]!;
      if (type === "unit") expect(p.getVisibleCard(id)?.keywords).toContain("HighManeuver");
      else expect(p.getVisibleCard(id)?.keywords).not.toContain("HighManeuver");
      return { p, op, id, targets: op.getCardsInZone("battleArea") };
    }
    it.each([
      ["unit", 0],
      ["pilot", 1],
    ] as const)(
      "after a Zeon %s goes to trash, rests just the chosen enemy with 4 or less AP",
      (type, i) => {
        const { p, op, id, targets } = deploy(type);
        expect(p.getBoardView().pendingChoice).toMatchObject({
          kind: "targetSelection",
          minTargets: 1,
          maxTargets: 1,
          legalTargetIds: targets.slice(0, 2),
        });
        for (const invalid of [id, targets[2]!]) {
          expectFailure(p.resolveEffect({ targets: [invalid] }), "ILLEGAL_TARGET");
        }
        expectSuccess(p.resolveEffect({ targets: [targets[i]!] }));
        expect(targets.map((id) => op.isExhausted(id))).toEqual(
          i === 0 ? [true, false, false] : [false, true, false],
        );
        expect(p.isExhausted(id)).toBe(false);
      },
    );
    it("checks only the card moved by this effect, not another Zeon in trash or the next card", () => {
      const { p, op, targets } = deploy("wrong");
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(targets.every((id) => !op.isExhausted(id))).toBe(true);
    });
    it("places the top card in trash even when there is no target", () => {
      const { p, id } = deploy("unit", false);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.isExhausted(id)).toBe(false);
    });
  });
});
