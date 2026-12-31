import { inspectionBase, inspectTopFirst } from "../../../test-helpers/deck-look-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { getLogsOfType } from "@tcg/gundam-engine";
import { st11CharSZGok001 } from "./001-char-s-z-gok.ts";

/** @behavioral-proof complete */
describe("Char's Z'Gok (ST11-001)", () => {
  describePlayLimits(st11CharSZGok001, 4, 3);
  describe("【During Pair】While 2 or more other friendly (Marine) Units are in play, enemy Units can't choose this Unit as their attack target.", () => {
    function defense({ paired = true, otherMarines = 2 } = {}) {
      const pilot = createMockPilot({ name: "Not a Link", level: 0, cost: 0 });
      const marines = Array.from({ length: otherMarines }, () =>
        createMockUnit({ traits: ["marine"] }),
      );
      const enemy = createMockUnit({ ap: 3, hp: 3 });
      const game = GundamTestEngine.create(
        {
          play: [
            { card: st11CharSZGok001, exhausted: true },
            ...marines,
            { card: createMockUnit(), exhausted: true },
          ],
          hand: [pilot],
          deck: 4,
          resourceArea: activeResources(1),
        },
        { play: [enemy, createMockUnit({ traits: ["marine"] })], deck: 4 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const source = p.getCardsInZone("battleArea")[0]!;
      if (paired) expectSuccess(p.assignPilot(pilot, st11CharSZGok001));
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      return { p, op, source, id: op.getCardsInZone("battleArea")[0]! };
    }
    it.each([2, 3])("excludes the paired Unit with %i other friendly Marines", (otherMarines) => {
      const { op, source, id } = defense({ otherMarines });
      expect(op.getLegalAttackTargets(id)).not.toContain(source);
      expectFailure(op.enterBattle(id, source), "INVALID_TARGET");
      expectSuccess(op.enterBattle(id, "direct"));
    });
    it.each([{ paired: false }, { otherMarines: 1 }, { otherMarines: 0 }])(
      "permits attacks with %j, ignoring itself and enemy Marines",
      (options) => {
        const { op, source, id } = defense(options);
        expect(op.getLegalAttackTargets(id)).toContain(source);
        expectSuccess(op.enterBattle(id, source));
      },
    );
  });
  describe("【Deploy】If another friendly (Marine) Unit is in play, choose 1 enemy Unit that is Lv.2 or lower. Return it to the bottom of its owner's deck.", () => {
    function deploy({ level = 2, paired = false, marine = true } = {}) {
      const unit = createMockUnit({ level, name: "Target" });
      const other = createMockUnit({ level: 3 });
      const pilot = createMockPilot({ level: 0, cost: 0 });
      const ally = createMockUnit({ level: 1, traits: marine ? ["marine"] : ["zeon"] });
      const game = GundamTestEngine.create(
        {
          play: [unit, other],
          baseSection: [inspectionBase()],
          hand: [pilot],
          resourceArea: activeResources(1),
          deck: 4,
        },
        {
          play: [ally],
          hand: [st11CharSZGok001],
          resourceArea: activeResources(4),
          deck: 4,
        },
      );
      const owner = game.asPlayer(PLAYER_ONE),
        actor = game.asPlayer(PLAYER_TWO);
      const [target, high] = owner.getCardsInZone("battleArea");
      const pilotId = owner.getHand()[0]!;
      if (paired) expectSuccess(owner.assignPilot(pilot, unit));
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      const deck = owner.deckCount();
      expectSuccess(actor.deployUnit(st11CharSZGok001));
      return { game, owner, actor, unit, target: target!, high: high!, pilotId, deck };
    }
    it.each([1, 2])(
      "returns the chosen level %i enemy to the bottom of its owner's deck",
      (level) => {
        const { actor, owner, target, deck, high, game } = deploy({ level });
        expect(actor.getBoardView().pendingChoice).toMatchObject({
          kind: "targetSelection",
          legalTargetIds: [target],
        });
        expectFailure(actor.resolveEffect({ targets: [high] }), "ILLEGAL_TARGET");
        expectFailure(
          actor.resolveEffect({ targets: [actor.getCardsInZone("battleArea")[0]!] }),
          "ILLEGAL_TARGET",
        );
        expectSuccess(actor.resolveEffect({ targets: [target] }));
        expect(owner.deckCount()).toBe(deck + 1);
        expect(owner.getCardsInZone("battleArea")).toEqual([high]);
        expect(owner.getBoardView().pendingChoice).toBeUndefined();
        passTurnThroughPublicMoves(game, PLAYER_TWO);
        expect(inspectTopFirst(owner, actor).at(-1)).toBe(target);
      },
    );
    it.each([{ level: 3 }, { marine: false }])("offers no choice with %j", (options) => {
      const { actor, owner, target, deck } = deploy(options);
      expect(actor.getBoardView().pendingChoice).toBeUndefined();
      expect(owner.deckCount()).toBe(deck);
      expect(owner.getCardsInZone("battleArea")).toContain(target);
    });
    it.each([0, 1])("Q427 gives the owner the private bottom order (option %i)", (index) => {
      const { actor, owner, target, high, pilotId, deck, game } = deploy({ paired: true });
      expectSuccess(actor.resolveEffect({ targets: [target] }));
      expect(owner.getBoardView().pendingChoice).toMatchObject({
        kind: "chooseOne",
        controllerId: PLAYER_ONE,
        options: [
          { index: 0, label: "Unit on the bottom" },
          { index: 1, label: "Pilot on the bottom" },
        ],
      });
      expectFailure(actor.resolveEffect({ chooseOneAnswers: { 0: index } }));
      expectFailure(
        owner.resolveEffect({ chooseOneAnswers: { 0: 2 } }),
        "INVALID_CHOOSE_ONE_OPTION",
      );
      const result = owner.resolveEffect({ chooseOneAnswers: { 0: index } });
      expectSuccess(result);
      expect(owner.deckCount()).toBe(deck + 2);
      expect(owner.getCardsInZone("battleArea")).toEqual([high]);
      expect(actor.getBoardView().pendingChoice).toBeUndefined();
      expect(actor.getVisibleDefinition(target)).toBeUndefined();
      expect(actor.getVisibleDefinition(pilotId)).toBeUndefined();
      // CR 4-1-7: the public movement order must not identify the chosen permutation.
      const moves = getLogsOfType(game, "gundam.effect.movedToZone", PLAYER_TWO);
      expect(moves.map((log) => log.typed.values)).toMatchObject([
        { cardId: target, from: "battleArea", to: "deck" },
        { cardId: pilotId, from: "battleArea", to: "deck" },
      ]);
      if (!result.success) throw new Error("Unresolved order");
      expect(JSON.stringify(result.moveLogs)).not.toMatch(
        /chooseOneAnswers|on the bottom|outermost/,
      );
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      expect(inspectTopFirst(owner, actor).slice(-2)).toEqual(
        index === 0 ? [pilotId, target] : [target, pilotId],
      );
    });
  });
});
