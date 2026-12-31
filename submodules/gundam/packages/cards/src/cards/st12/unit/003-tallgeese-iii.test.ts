import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { st12Tallgeese003 } from "./003-tallgeese-iii.ts";

/** @behavioral-proof complete */
describe("Tallgeese \u2162 (ST12-003)", () => {
  describePlayLimits(st12Tallgeese003, 5, 4);

  describe("【Once per Turn】During your turn, when this Unit destroys an enemy Unit with damage, deal 1 damage to all enemy Units with 3 or less AP.", () => {
    function battle({ mutual = false, other = false, keep = false } = {}) {
      const ally = createMockUnit({ ap: 4, hp: 3 }),
        target = createMockUnit({ ap: mutual ? 4 : 1, hp: keep ? 5 : 4 });
      const low = createMockUnit({ ap: 1, hp: 3 }),
        edge = createMockUnit({ ap: 3, hp: 4 }),
        high = createMockUnit({ ap: 4, hp: 3 });
      const game = GundamTestEngine.create(
        { play: [st12Tallgeese003, ally], deck: 5 },
        { play: [{ card: target, exhausted: true }, low, edge, high], deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO),
        enemy = op.getCardsInZone("battleArea")[0]!;
      expectSuccess(p.enterBattle(other ? ally : st12Tallgeese003, enemy));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      return { p, op, enemy, low, edge, high, ally };
    }
    it("deals exactly one to every remaining eligible enemy, including AP three", () => {
      const { p, op, enemy, low, edge, high, ally } = battle();
      expect(op.getCardZone(enemy)).toBe(`trash:${PLAYER_TWO}`);
      expect(op.getDamage(low)).toBe(1);
      expect(op.getDamage(edge)).toBe(1);
      expect(op.getDamage(high)).toBe(0);
      expect(p.getDamage(ally)).toBe(0);
      expect(p.getDamage(st12Tallgeese003)).toBe(1);
    });
    it("still resolves when both Units are destroyed (Q438)", () => {
      const { p, op, enemy, edge } = battle({ mutual: true });
      expect(op.getCardZone(enemy)).toBe(`trash:${PLAYER_TWO}`);
      expect(p.getCardZone(st12Tallgeese003)).toBe(`trash:${PLAYER_ONE}`);
      expect(op.getDamage(edge)).toBe(1);
    });
    it("requires destruction, not just damage", () => {
      const { op, enemy, edge } = battle({ keep: true });
      expect(op.getDamage(enemy)).toBe(4);
      expect(op.getDamage(edge)).toBe(0);
    });
    it("ignores destruction by another friendly Unit", () => {
      const { op, enemy, edge } = battle({ other: true });
      expect(op.getCardZone(enemy)).toBe(`trash:${PLAYER_TWO}`);
      expect(op.getDamage(edge)).toBe(0);
    });
    it("does not trigger when defending during the other player's turn", () => {
      const attacker = createMockUnit({ ap: 1, hp: 3 }),
        survivor = createMockUnit({ ap: 2, hp: 3 });
      const game = GundamTestEngine.create(
        { play: [attacker, survivor] },
        { play: [{ card: st12Tallgeese003, exhausted: true }] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.enterBattle(attacker, op.getCardsInZone("battleArea")[0]!));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(p.getCardZone(attacker)).toBe(`trash:${PLAYER_ONE}`);
      expect(p.getDamage(survivor)).toBe(0);
    });
    it("counts the Unit's gained damage effect once, including a lethal follow-up (Q439)", () => {
      const pilot = createMockPilot({
        cost: 0,
        level: 0,
        effects: [
          {
            type: "activated",
            activation: { timing: ["activate:main"] },
            directives: [
              {
                action: {
                  action: "dealDamage",
                  amount: 1,
                  target: { owner: "opponent", cardType: "unit", count: 1 },
                },
              },
            ],
            sourceText: "Deal one to a chosen enemy.",
          },
        ],
      });
      const kills = [
        createMockUnit({ hp: 1, ap: 1 }),
        createMockUnit({ hp: 1, ap: 2 }),
        createMockUnit({ hp: 1, ap: 5 }),
      ];
      const survivor = createMockUnit({ hp: 4, ap: 2 });
      const game = GundamTestEngine.create(
        { play: [st12Tallgeese003], hand: [pilot], deck: 5 },
        { play: [...kills, survivor], deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO),
        pilotId = p.getHand()[0]!;
      expectSuccess(p.assignPilot(pilot, st12Tallgeese003));
      const [first, second, third] = op.getCardsInZone("battleArea");
      expectSuccess(p.activateAbility(pilotId, 0));
      expectSuccess(p.resolveEffect({ targets: [first!] }));
      expect(op.getCardZone(first!)).toBe(`trash:${PLAYER_TWO}`);
      expect(op.getCardZone(second!)).toBe(`trash:${PLAYER_TWO}`);
      expect(op.getDamage(survivor)).toBe(1);
      expectSuccess(p.activateAbility(pilotId, 0));
      expectSuccess(p.resolveEffect({ targets: [third!] }));
      expect(op.getCardZone(third!)).toBe(`trash:${PLAYER_TWO}`);
      expect(op.getDamage(survivor)).toBe(1);
    });
  });
});
