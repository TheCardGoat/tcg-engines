import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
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
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd04Kindhearted101 } from "../../gd04/command/101-kindhearted.ts";
import { gd06GodOfWarGhingnham109 } from "./109-god-of-war-ghingnham.ts";
import { gd06TeachingNewTechniques115 } from "./115-teaching-new-techniques.ts";

/** @behavioral-proof complete */
describe("Teaching New Techniques (GD06-115)", () => {
  describeCommandLimits(gd06TeachingNewTechniques115, 4, 3, "main");
  describe("【Main】Choose 1 enemy Unit that is Lv.4 or lower. Destroy it. Then, deploy 1 [Sazabi]((Neo Zeon)･AP4･HP4) Unit token. The destroyed Unit's owner deploys 1 [Nu Gundam]((Londo Bell)･AP3･HP3･<First Strike>) Unit token.", () => {
    function setup(level = 4, protectedUnit = false) {
      const friendly = createMockUnit({ ap: 1, level: 2, hp: 3 });
      const target = createMockUnit({ level, ap: 4, hp: 3 });
      const high = createMockUnit({ level: 5, ap: 0, hp: 5 });
      const game = GundamTestEngine.create(
        {
          hand: [gd06TeachingNewTechniques115],
          play: [friendly],
          resourceArea: [...activeResources(3), ...restedResources(1)],
          deck: 4,
        },
        {
          play: [target, { card: high, exhausted: true }],
          hand: protectedUnit ? [gd04Kindhearted101] : [],
          resourceArea: activeResources(3),
          deck: 4,
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const [id, higher] = op.getCardsInZone("battleArea");
      const friend = p.getCardsInZone("battleArea")[0]!;
      if (protectedUnit) {
        expectSuccess(p.enterBattle(friend, higher!));
        expectSuccess(op.passBlock());
        expectSuccess(op.playCommand(gd04Kindhearted101));
        expectSuccess(p.passBattleAction());
        expectSuccess(op.passBattleAction());
      }
      function resolve() {
        expectSuccess(p.playCommand(gd06TeachingNewTechniques115, { targets: [id!] }));
        return {
          sazabi: p.getCardsInZone("battleArea")[1]!,
          nu: op.getCardsInZone("battleArea")[1]!,
        };
      }
      return { game, p, op, id: id!, higher: higher!, friend, resolve };
    }
    it.each([4, 1])("Q542 gives only the destroyed level %i Unit's owner a Nu Gundam", (level) => {
      const { p, op, id, higher, friend, resolve } = setup(level);
      const { sazabi, nu } = resolve();
      expect(op.getCardZone(id)).toBe(`trash:${PLAYER_TWO}`);
      expect(p.getCardZone(gd06TeachingNewTechniques115)).toBe(`trash:${PLAYER_ONE}`);
      expect(p.getCardsInZone("battleArea")).toEqual([friend, sazabi]);
      expect(op.getCardsInZone("battleArea")).toEqual([higher, nu]);
      expect(p.getVisibleDefinition(sazabi)).toMatchObject({
        name: "Sazabi",
        cardNumber: "T-033",
        traits: ["neo zeon"],
        ap: 4,
        hp: 4,
      });
      expect(op.getVisibleDefinition(nu)).toMatchObject({
        name: "Nu Gundam",
        cardNumber: "T-034",
        traits: ["londo bell"],
        ap: 3,
        hp: 3,
      });
      expect(op.getVisibleCard(nu)).toMatchObject({
        ownerId: PLAYER_TWO,
        keywords: ["FirstStrike"],
        exhausted: false,
      });
      expect(p.getVisibleCard(sazabi)).toMatchObject({ ownerId: PLAYER_ONE, exhausted: false });
      expectFailure(p.enterBattle(sazabi, "direct"), "CANNOT_ATTACK");
    });
    it("keeps the original owner's identity after a destroyed Unit token leaves the game", () => {
      const game = GundamTestEngine.create(
        {
          hand: [gd06GodOfWarGhingnham109],
          resourceArea: activeResources(4),
          deck: 4,
        },
        { hand: [gd06TeachingNewTechniques115], resourceArea: activeResources(4), deck: 4 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.playCommand(gd06GodOfWarGhingnham109));
      expectSuccess(p.resolveEffect({ chooseOneAnswers: { 0: 1 } }));
      const [token] = p.getCardsInZone("battleArea");
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expectSuccess(op.playCommand(gd06TeachingNewTechniques115, { targets: [token!] }));
      expect(p.getCardsInZone("trash")).not.toContain(token);
      const units = p.getCardsInZone("battleArea");
      expect(units).toHaveLength(1);
      expect(p.getVisibleDefinition(units[0]!)).toMatchObject({
        name: "Nu Gundam",
        cardNumber: "T-034",
      });
      expect(p.getVisibleDefinition(op.getCardsInZone("battleArea")[0]!)).toMatchObject({
        name: "Sazabi",
        cardNumber: "T-033",
      });
    });
    it("gives the new Nu Gundam first strike on attack", () => {
      const { game, p, op, friend, higher, resolve } = setup();
      const { nu } = resolve();
      expectSuccess(p.enterBattle(friend, higher));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expectSuccess(op.enterBattle(nu, friend));
      expectSuccess(p.passBlock());
      expectSuccess(p.passBattleAction());
      expectSuccess(op.passBattleAction());
      expect(p.getCardZone(friend)).toBe(`trash:${PLAYER_ONE}`);
      expect(op.getDamage(nu)).toBe(0);
    });
    it.each(["friend", "higher"] as const)(
      "refuses %s and offers only the legal enemy",
      (wrong) => {
        const x = setup();
        expectSuccess(x.p.playCommand(gd06TeachingNewTechniques115));
        expect(x.p.getBoardView().pendingChoice).toMatchObject({
          kind: "targetSelection",
          legalTargetIds: [x.id],
        });
        expectFailure(x.p.resolveEffect({ targets: [x[wrong]] }), "ILLEGAL_TARGET");
        expectSuccess(x.p.resolveEffect({ targets: [x.id] }));
        expect(x.op.getCardZone(x.id)).toBe(`trash:${PLAYER_TWO}`);
      },
    );
    it("fails before payment without a legal enemy", () => {
      const { p } = setup(5);
      expectFailure(p.playCommand(gd06TeachingNewTechniques115), "NO_LEGAL_TARGETS");
      expect(p.getCardZone(gd06TeachingNewTechniques115)).toBe(`hand:${PLAYER_ONE}`);
      expect(p.getCardsInZone("resourceArea").filter((id) => !p.isExhausted(id))).toHaveLength(3);
    });
    it("5-20-2 permits Sazabi after prevention but there is no destroyed Unit for the second token", () => {
      const { p, op, id, resolve } = setup(4, true);
      const { sazabi } = resolve();
      expect(op.getCardZone(id)).toBe(`battleArea:${PLAYER_TWO}`);
      expect(op.getCardsInZone("battleArea")).toHaveLength(2);
      expect(p.getVisibleDefinition(sazabi)).toMatchObject({ name: "Sazabi" });
    });
  });
});
