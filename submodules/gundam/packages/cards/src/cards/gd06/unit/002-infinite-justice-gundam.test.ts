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
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import {
  resolveUnitBattle,
  restUnitsByAttackingDirectly,
} from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06InfiniteJusticeGundam002 } from "./002-infinite-justice-gundam.ts";

/** @behavioral-proof complete */
describe("Infinite Justice Gundam (GD06-002)", () => {
  describePlayLimits(gd06InfiniteJusticeGundam002, 7, 6);
  describe("【Once per Turn】During your turn, when this Unit destroys an enemy card with battle damage, choose 1 of your (Orb) Units. It recovers 3 HP.", () => {
    function setup() {
      const partner = createMockUnit({ traits: ["orb"], hp: 7, ap: 2 });
      const other = createMockUnit({ traits: ["zaft"], hp: 7, ap: 2 });
      const game = GundamTestEngine.create(
        {
          play: [
            { card: gd06InfiniteJusticeGundam002, damage: 4 },
            { card: partner, damage: 4 },
            { card: other, damage: 3 },
          ],
        },
        {
          play: [{ card: createMockUnit({ hp: 2, ap: 0 }), exhausted: true }],
          shieldArea: [createMockUnit()],
          baseSection: [createMockBase({ hp: 3 })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      return {
        p,
        op,
        game,
        own: p.getCardsInZone("battleArea"),
        foe: op.getCardsInZone("battleArea")[0]!,
      };
    }
    it.each([0, 1])(
      "Q489 recovers exactly 3 HP on the chosen Orb Unit (%i) after a Unit is destroyed",
      (i) => {
        const { p, op, game, own, foe } = setup();
        resolveUnitBattle(game, PLAYER_ONE, own[0]!, foe);
        expect(op.getCardZone(foe)).toBe(`trash:${PLAYER_TWO}`);
        chooseSingleTarget(p, op, own.slice(0, 2), own[i]!, [own[2]!]);
        expect(own.map((id) => p.getDamage(id))).toEqual(i === 0 ? [1, 4, 3] : [4, 1, 3]);
      },
    );
    it.each([true, false])("Q489 also counts a destroyed shield area card (Base %s)", (base) => {
      const game = GundamTestEngine.create(
        {
          play: [{ card: gd06InfiniteJusticeGundam002, damage: 4 }],
        },
        {
          baseSection: base ? [createMockBase({ hp: 2 })] : [],
          shieldArea: [createMockUnit(), createMockUnit()],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const id = p.getCardsInZone("battleArea")[0]!;
      restUnitsByAttackingDirectly(game, PLAYER_ONE, [id]);
      expect(op.getCardsInZone("baseSection")).toHaveLength(0);
      expect(op.shieldCount()).toBe(base ? 2 : 1);
      chooseSingleTarget(p, op, [id], id);
      expect(p.getDamage(id)).toBe(1);
    });
    it("does not recover twice when it destroys both a Base and a Shield this turn", () => {
      const ready = createMockCommand({
        level: 0,
        cost: 0,
        effects: [
          {
            type: "command",
            activation: { timing: ["main"] },
            sourceText: "Choose 1 of your Units. Set it as active.",
            directives: [
              {
                action: {
                  action: "setActive",
                  target: { owner: "friendly", cardType: "unit", count: 1 },
                },
              },
            ],
          },
        ],
      });
      const game = GundamTestEngine.create(
        {
          play: [{ card: gd06InfiniteJusticeGundam002, damage: 4 }],
          hand: [ready],
        },
        {
          baseSection: [createMockBase({ hp: 2 })],
          shieldArea: [createMockUnit(), createMockUnit()],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const id = p.getCardsInZone("battleArea")[0]!;
      restUnitsByAttackingDirectly(game, PLAYER_ONE, [id]);
      chooseSingleTarget(p, op, [id], id);
      expectSuccess(p.playCommand(ready, { targets: [id] }));
      restUnitsByAttackingDirectly(game, PLAYER_ONE, [id]);
      expect(op.shieldCount()).toBe(1);
      expect(p.getDamage(id)).toBe(1);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
    });
    it("cannot recover when a different friendly Unit destroys an enemy", () => {
      const { p, op, game, own, foe } = setup();
      resolveUnitBattle(game, PLAYER_ONE, own[1]!, foe);
      expect(op.getCardZone(foe)).toBe(`trash:${PLAYER_TWO}`);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.getDamage(gd06InfiniteJusticeGundam002)).toBe(4);
    });
    it("does not recover after destroying an enemy on the opponent's turn", () => {
      const game = GundamTestEngine.create(
        {
          play: [{ card: gd06InfiniteJusticeGundam002, damage: 1, exhausted: true }],
        },
        { play: [createMockUnit({ ap: 1, hp: 2 })] },
        { initialActivePlayer: PLAYER_TWO },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      resolveUnitBattle(
        game,
        PLAYER_TWO,
        op.getCardsInZone("battleArea")[0]!,
        p.getCardsInZone("battleArea")[0]!,
      );
      expect(op.getCardsInZone("battleArea")).toHaveLength(0);
      expect(p.getDamage(gd06InfiniteJusticeGundam002)).toBe(2);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
    });
  });
  describe("【Deploy】You may choose 3 Unit cards from your trash. Exile them from the game. If you do, choose 1 active enemy Unit. Return it to its owner's hand.", () => {
    function deploy(count = 4) {
      const game = GundamTestEngine.create(
        {
          hand: [gd06InfiniteJusticeGundam002],
          resourceArea: [...activeResources(6), ...restedResources(1)],
          trash: [...Array.from({ length: count }, () => createMockUnit()), createMockPilot()],
        },
        {
          play: [createMockUnit(), createMockUnit(), { card: createMockUnit(), exhausted: true }],
          trash: [createMockUnit()],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = op.getCardsInZone("battleArea"),
        trash = p.getCardsInZone("trash");
      expectSuccess(p.deployUnit(gd06InfiniteJusticeGundam002));
      return { p, op, ids, trash };
    }
    it("requires three friendly Unit cards before returning one active enemy", () => {
      const { p, op, ids, trash } = deploy();
      answerOptional(p, true);
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        minTargets: 3,
        maxTargets: 3,
        legalTargetIds: trash.slice(0, 4),
      });
      expectFailure(p.resolveEffect({ targets: trash.slice(0, 2) }), "WRONG_TARGET_COUNT");
      for (const invalid of [trash.at(-1)!, op.getCardsInZone("trash")[0]!]) {
        expectFailure(
          p.resolveEffect({ targets: [trash[0]!, trash[1]!, invalid] }),
          "ILLEGAL_TARGET",
        );
      }
      const selected = trash.slice(1, 4);
      expectSuccess(p.resolveEffect({ targets: selected }));
      expect(p.getCardsInZone("removalArea")).toEqual(selected);
      expect(op.getCardsInZone("removalArea")).toEqual(selected);
      for (const id of selected) expect(p.getCardZone(id)).toBe("removalArea");
      expect(p.getCardsInZone("trash")).toEqual([trash[0], trash[4]]);
      chooseSingleTarget(p, op, ids.slice(0, 2), ids[1]!, [
        ids[2]!,
        p.getCardsInZone("battleArea")[0]!,
      ]);
      expect(op.getHand()).toEqual([ids[1]]);
    });
    it.each([2, 3])(
      "does not return an enemy without exiling three Units (available: %i)",
      (count) => {
        const { p, op, ids, trash } = deploy(count);
        if (count === 3) answerOptional(p, false);
        expect(p.getBoardView().pendingChoice).toBeUndefined();
        expect(p.getCardsInZone("trash")).toEqual(trash);
        expect(op.getCardsInZone("battleArea")).toEqual(ids);
        expect(op.getHand()).toEqual([]);
      },
    );
  });
});
