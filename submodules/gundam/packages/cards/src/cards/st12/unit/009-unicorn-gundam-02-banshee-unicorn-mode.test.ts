import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockBase,
  createMockCommand,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { st12UnicornGundam02BansheeUnicornMode009 } from "./009-unicorn-gundam-02-banshee-unicorn-mode.ts";

/** @behavioral-proof complete */
describe("Unicorn Gundam 02 Banshee (Unicorn Mode) (ST12-009)", () => {
  describePlayLimits(st12UnicornGundam02BansheeUnicornMode009, 4, 3);
  describe("【Destroyed】If there is a player with 3 or less Shields, choose 1 Unit card that is Lv.6 or higher from your trash. Add it to your hand. If you do, discard 1.", () => {
    function destroyed(own: number, enemy: number, eligible = true) {
      const threat = createMockUnit({ ap: 4, hp: 6 });
      const fields = (count: number) => ({
        shieldArea: Array.from({ length: count }, () => createMockUnit()),
        baseSection: [createMockBase()],
      });
      const game = GundamTestEngine.create(
        {
          play: [st12UnicornGundam02BansheeUnicornMode009],
          hand: [createMockCommand()],
          trash: [
            createMockUnit({ level: 5 }),
            createMockPilot({ level: 7 }),
            ...(eligible ? [createMockUnit({ level: 6 }), createMockUnit({ level: 7 })] : []),
          ],
          ...fields(own),
        },
        {
          play: [{ card: threat, exhausted: true }],
          trash: [createMockUnit({ level: 6 })],
          ...fields(enemy),
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const trash = p.getCardsInZone("trash"),
        filler = p.getHand()[0]!;
      expectSuccess(
        p.enterBattle(
          st12UnicornGundam02BansheeUnicornMode009,
          op.getCardsInZone("battleArea")[0]!,
        ),
      );
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(p.getCardZone(st12UnicornGundam02BansheeUnicornMode009)).toBe(`trash:${PLAYER_ONE}`);
      return { p, op, trash, filler };
    }
    it.each([
      [3, 4, 2],
      [4, 3, 3],
      [2, 1, 3],
    ])(
      "Q442–443 includes either player, excludes Bases (%i and %i Shields) and recovers Unit %i",
      (own, enemy, i) => {
        const { p, op, trash, filler } = destroyed(own, enemy);
        const target = trash[i]!;
        expect(p.getBoardView().pendingChoice).toMatchObject({
          kind: "targetSelection",
          minTargets: 1,
          maxTargets: 1,
          legalTargetIds: trash.slice(2),
        });
        for (const invalid of [trash[0]!, trash[1]!, op.getCardsInZone("trash")[0]!]) {
          expectFailure(p.resolveEffect({ targets: [invalid] }), "ILLEGAL_TARGET");
        }
        expectSuccess(p.resolveEffect({ targets: [target] }));
        expect(p.getHand()).toEqual([filler, target]);
        expect(p.getBoardView().pendingChoice).toMatchObject({
          kind: "targetSelection",
          minTargets: 1,
          maxTargets: 1,
          legalTargetIds: [filler, target],
        });
        const discard = own === 3 ? target : filler;
        expectSuccess(p.resolveEffect({ targets: [discard] }));
        expect(p.getCardZone(discard)).toBe(`trash:${PLAYER_ONE}`);
        expect(p.getHand()).toEqual([discard === target ? filler : target]);
        expect(p.getBoardView().pendingChoice).toBeUndefined();
      },
    );
    it.each([
      [4, 4, true],
      [2, 3, false],
    ] as const)(
      "does not discard without a successful recovery (%i / %i, eligible %s)",
      (a, b, eligible) => {
        const { p, filler, trash } = destroyed(a, b, eligible);
        expect(p.getHand()).toEqual([filler]);
        expect(p.getCardsInZone("trash")).toHaveLength(trash.length + 1);
        expect(p.getBoardView().pendingChoice).toBeUndefined();
      },
    );
  });
});
