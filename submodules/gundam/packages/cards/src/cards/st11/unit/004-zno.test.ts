import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { st11Zno004 } from "./004-zno.ts";

/** @behavioral-proof complete */
describe("ZnO (ST11-004)", () => {
  describePlayLimits(st11Zno004, 3, 3);
  describe("【Deploy】Deploy 1 rested [GOOhN]((ZAFT) (Marine)･AP1･HP1) Unit token.", () => {
    it("deploys a rested GOOhN with both printed traits", () => {
      const foe = createMockUnit();
      const game = GundamTestEngine.create(
        { hand: [st11Zno004], resourceArea: activeResources(3), deck: 4 },
        { play: [foe], deck: 4 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployUnit(st11Zno004));
      const field = p.getCardsInZone("battleArea");
      expect(field).toHaveLength(2);
      const token = field[1]!;
      expect(p.getVisibleDefinition(token)).toMatchObject({
        name: "GOOhN",
        cardNumber: "T-028",
        traits: ["zaft", "marine"],
        ap: 1,
        hp: 1,
      });
      expect(op.getVisibleCard(token)).toMatchObject({ ownerId: PLAYER_ONE, exhausted: true });
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expectSuccess(op.enterBattle(foe, token));
    });
    it("Q429 requires a Unit already on the field to be trashed when the token makes seven", () => {
      const units = Array.from({ length: 5 }, () => createMockUnit());
      const game = GundamTestEngine.create({
        hand: [st11Zno004],
        play: units,
        resourceArea: activeResources(3),
        deck: 4,
      });
      const p = game.asPlayer(PLAYER_ONE);
      const before = p.getCardsInZone("battleArea");
      expectSuccess(p.deployUnit(st11Zno004));
      const [source, token] = p.getCardsInZone("battleArea").slice(5);
      const choice = p.getBoardView().pendingChoice;
      expect(choice).toMatchObject({
        kind: "targetSelection",
        legalTargetIds: [...before, source],
      });
      expectFailure(p.resolveEffect({ targets: [token!] }));
      p.must.resolveTargets(units[0]!);
      expect(p.getCardZone(units[0]!)).toBe(`trash:${PLAYER_ONE}`);
      expect(p.getCardsInZone("battleArea")).toEqual([...before.slice(1), source, token]);
      expect(p.getVisibleDefinition(token!)).toMatchObject({ cardNumber: "T-028" });
    });
    it("does not create another token merely for being in play", () => {
      const game = GundamTestEngine.create({ play: [st11Zno004], deck: 5 }, { deck: 5 });
      const p = game.asPlayer(PLAYER_ONE);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      expect(p.getCardsInZone("battleArea")).toHaveLength(1);
    });
  });
});
