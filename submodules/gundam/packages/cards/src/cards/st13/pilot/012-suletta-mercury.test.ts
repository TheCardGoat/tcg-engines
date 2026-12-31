import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockCommand,
  expectSuccess,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";

import { st13SulettaMercury012 } from "./012-suletta-mercury.ts";

/** @behavioral-proof complete */
describe("Suletta Mercury (ST13-012)", () => {
  describePlayLimits(st13SulettaMercury012, 4, 1);
  describePilotBurst(st13SulettaMercury012);

  describe("【Once per Turn】When an enemy Unit is destroyed with effect damage while this Unit is attacking, draw 1.", () => {
    function attack({ direct = false, other = false, nonlethal = false } = {}) {
      const target = { owner: "opponent", cardType: "unit", count: 1 } as const;
      const spell = createMockCommand({
        level: 0,
        cost: 0,
        effects: [
          {
            type: "command",
            activation: { timing: ["action"] },
            directives: [
              {
                action: direct
                  ? { action: "destroy", target }
                  : { action: "dealDamage", amount: 2, target },
              },
            ],
            sourceText: direct ? "Destroy a chosen enemy." : "Deal two to a chosen enemy.",
          },
        ],
      });
      const host = createMockUnit({ ap: 2, hp: 3 }),
        ally = createMockUnit({ ap: 2, hp: 3 });
      const victim = createMockUnit({ hp: nonlethal ? 4 : 3 }),
        second = createMockUnit({ hp: 2 });
      const game = GundamTestEngine.create(
        {
          play: [host, ally],
          hand: [st13SulettaMercury012, spell, spell],
          resourceArea: activeResources(4),
          deck: 6,
        },
        { play: [{ card: victim, damage: 1 }, second], deck: 6, shieldArea: [createMockUnit()] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const [pilot, a, b] = p.getHand();
      expectSuccess(p.assignPilot(st13SulettaMercury012, host));
      expect(p.getPilotId(host)).toBe(pilot);
      expectSuccess(p.enterBattle(other ? ally : host, "direct"));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      const [first, next] = op.getCardsInZone("battleArea");
      expectSuccess(p.playCommand(a!, { targets: [first!] }));
      return { p, op, first: first!, next: next!, b: b!, victim };
    }
    it("draws one on an enemy destroyed with effect damage", () => {
      const { p, op, first } = attack();
      expect(op.getCardZone(first)).toBe(`trash:${PLAYER_TWO}`);
      expect(p.getHand()).toHaveLength(2);
    });
    it("limits the draw to once even on a second destruction in the same battle", () => {
      const { p, op, b, next } = attack();
      expectSuccess(op.passBattleAction());
      expectSuccess(p.playCommand(b, { targets: [next] }));
      expect(op.getCardZone(next)).toBe(`trash:${PLAYER_TWO}`);
      expect(p.getHand()).toHaveLength(1);
    });
    it("ignores an effect that destroys a damaged Unit without dealing damage (Q459)", () => {
      const { p, op, first } = attack({ direct: true });
      expect(op.getCardZone(first)).toBe(`trash:${PLAYER_TWO}`);
      expect(p.getHand()).toHaveLength(1);
    });
    it("requires the paired Unit to be attacking", () => {
      const { p, op, first } = attack({ other: true });
      expect(op.getCardZone(first)).toBe(`trash:${PLAYER_TWO}`);
      expect(p.getHand()).toHaveLength(1);
    });
    it("requires lethal damage", () => {
      const { p, op, victim } = attack({ nonlethal: true });
      expect(op.getDamage(victim)).toBe(3);
      expect(p.getHand()).toHaveLength(1);
    });
    it("does not count battle damage", () => {
      const host = createMockUnit({ ap: 4, hp: 5 });
      const game = GundamTestEngine.create(
        {
          play: [host],
          hand: [st13SulettaMercury012],
          resourceArea: activeResources(4),
          deck: 6,
        },
        { play: [{ card: createMockUnit({ hp: 2 }), exhausted: true }], deck: 6 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO),
        enemy = op.getCardsInZone("battleArea")[0]!;
      expectSuccess(p.assignPilot(st13SulettaMercury012, host));
      expectSuccess(p.enterBattle(host, enemy));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(op.getCardZone(enemy)).toBe(`trash:${PLAYER_TWO}`);
      expect(p.getHand()).toHaveLength(0);
    });
  });
});
