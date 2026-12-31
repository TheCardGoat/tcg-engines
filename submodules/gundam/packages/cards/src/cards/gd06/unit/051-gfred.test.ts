import { visibleNumbers, drawFixture } from "../../../test-helpers/visible-zone-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockCommand,
  createMockPilot,
  createMockResource,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { getLogsOfType } from "@tcg/gundam-engine";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06Gfred051 } from "./051-gfred.ts";

/** @behavioral-proof complete */
describe("GFreD (GD06-051)", () => {
  describePlayLimits(gd06Gfred051, 6, 5);
  describe("【Activate･Main】【Once per Turn】②, rest this Unit：Choose 1 (Alphacide) Unit card that is Lv.5 or lower from your trash. Deploy it.", () => {
    function setup(active = 2, rested = false) {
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
      const trait = ["alphacide"];
      const revived = createMockUnit({
        traits: trait,
        level: 5,
        cost: 5,
        effects: [
          {
            type: "triggered",
            activation: { timing: ["deploy"] },
            sourceText: "【Deploy】Draw 1.",
            directives: [{ action: { action: "draw", count: 1 } }],
          },
        ],
      });
      const { next, deck } = drawFixture();
      const game = GundamTestEngine.create(
        {
          play: [{ card: gd06Gfred051, exhausted: rested }],
          resourceArea: activeResources(active),
          hand: [ready, createMockUnit({ traits: trait, level: 1 })],
          deck,
          trash: [
            revived,
            createMockUnit({ traits: trait, level: 4 }),
            createMockUnit({ traits: trait, level: 6 }),
            createMockUnit({ traits: ["zeon"], level: 4 }),
            createMockPilot({ traits: trait, level: 4 }),
          ],
        },
        { trash: [createMockUnit({ traits: trait, level: 3 })] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const id = p.getCardsInZone("battleArea")[0]!,
        targets = p.getCardsInZone("trash");
      return { p, op, id, targets, game, ready, next };
    }
    it("Q516–517 pays two Resources, rests once, deploys for free and triggers the other Unit", () => {
      const { p, op, id, targets, game, next } = setup();
      const revived = targets[0]!;
      expectSuccess(p.activateAbility(id, 0));
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        minTargets: 1,
        maxTargets: 1,
        legalTargetIds: targets.slice(0, 2),
      });
      for (const invalid of [
        ...targets.slice(2),
        op.getCardsInZone("trash")[0]!,
        p.getHand()[1]!,
      ]) {
        expectFailure(p.resolveEffect({ targets: [invalid] }), "ILLEGAL_TARGET");
      }
      expectSuccess(p.resolveEffect({ targets: [revived] }));
      expect(p.isExhausted(id)).toBe(true);
      expect(p.getCardsInZone("resourceArea").every((r) => p.isExhausted(r))).toBe(true);
      expect(p.getCardsInZone("battleArea")).toEqual([id, revived]);
      expect(p.isExhausted(revived)).toBe(false);
      expect(visibleNumbers(p, "hand")).toContain(next.cardNumber);
      expect(p.deckCount()).toBe(4);
      expectFailure(p.enterBattle(revived, "direct"), "CANNOT_ATTACK");
      const moves = getLogsOfType(game, "gundam.effect.movedToZone", PLAYER_TWO);
      expect(moves.map((log) => log.typed.values)).toContainEqual({
        cardId: revived,
        from: "trash",
        to: "battleArea",
      });
    });
    it("cannot use the ability twice even when the source is set active again", () => {
      const { p, id, targets, ready } = setup(4);
      expectSuccess(p.activateAbility(id, 0, { targets: [targets[1]!] }));
      expectSuccess(p.playCommand(ready, { targets: [id] }));
      expect(p.isExhausted(id)).toBe(false);
      expectFailure(p.activateAbility(id, 0), "ABILITY_LIMIT_REACHED");
      expect(p.getCardsInZone("trash")).toContain(targets[0]);
    });
    it.each([
      [1, false, "INSUFFICIENT_RESOURCES"],
      [2, true, "COST_NOT_PAYABLE"],
    ] as const)(
      "checks the full cost before spending resources (%i, rested %s)",
      (count, rested, code) => {
        const { p, id, targets } = setup(count, rested);
        expectFailure(p.activateAbility(id, 0), code);
        expect(p.isExhausted(id)).toBe(rested);
        expect(p.getCardsInZone("resourceArea").every((r) => !p.isExhausted(r))).toBe(true);
        expect(p.getCardsInZone("trash")).toEqual(targets);
      },
    );
  });
  describe("【Deploy】If another friendly (Alphacide) Unit is in play, this Unit gains the following effect during this turn: ■At the end of the turn, choose 2 of your Resources. Set them as active.", () => {
    function deploy(trait = "alphacide") {
      const friend = createMockUnit({ traits: [trait] });
      const ex = {
        card: createMockResource({ name: "EX Resource" }),
        isToken: true,
        exhausted: false,
      };
      const game = GundamTestEngine.create(
        {
          hand: [gd06Gfred051],
          play: [friend],
          resourceArea: [...activeResources(6), ex],
          deck: 8,
        },
        {
          play: [createMockUnit({ traits: ["alphacide"] })],
          deck: 7,
          resourceArea: restedResources(1),
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployUnit(gd06Gfred051));
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      const resources = p.getCardsInZone("resourceArea");
      expect(resources).toHaveLength(7);
      const active = resources.filter((id) => !p.isExhausted(id));
      const rested = resources.filter((id) => p.isExhausted(id));
      expect(active).toHaveLength(2);
      expect(active).toContain(resources.at(-1));
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      return { game, p, op, resources, active, rested };
    }
    it("chooses exactly two friendly Resources at turn end and readies both", () => {
      const { game, p, op, resources, rested } = deploy();
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        minTargets: 2,
        maxTargets: 2,
        legalTargetIds: resources,
      });
      expectFailure(p.resolveEffect({ targets: [rested[0]!] }), "WRONG_TARGET_COUNT");
      expectFailure(
        p.resolveEffect({ targets: [rested[0]!, op.getCardsInZone("resourceArea")[0]!] }),
        "ILLEGAL_TARGET",
      );
      expectSuccess(p.resolveEffect({ targets: [rested[1]!, rested[3]!] }));
      expect(rested.map((id) => p.isExhausted(id))).toEqual([true, false, true, false, true]);
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
    });
    it("Q518–519 can choose active Resources including a real EX token", () => {
      const { p, active, rested } = deploy();
      expectSuccess(p.resolveEffect({ targets: active }));
      expect(rested.every((r) => p.isExhausted(r))).toBe(true);
      expect(active.some((r) => p.isExhausted(r))).toBe(false);
    });
    it("does not count the source or the opponent's Alphacide Unit", () => {
      const { p, rested } = deploy("zeon");
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(rested.every((r) => p.isExhausted(r))).toBe(true);
    });
  });
});
