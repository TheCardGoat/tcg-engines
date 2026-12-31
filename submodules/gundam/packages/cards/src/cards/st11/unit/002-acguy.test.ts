import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockCommand,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { st11Acguy002 } from "./002-acguy.ts";

/** @behavioral-proof complete */
describe("Acguy (ST11-002)", () => {
  describePlayLimits(st11Acguy002, 3, 2);
  describe("During your opponent's turn, while this Unit is rested, friendly (Marine) Units with 2 or less HP can't receive enemy effect damage.", () => {
    function setup({ rested = true, hp = 2, marine = true } = {}) {
      const friend = createMockUnit({ hp, ap: 0, traits: marine ? ["marine"] : ["zeon"] });
      const enemy = createMockUnit({ ap: 1, hp: 5 });
      function ping(owner: "friendly" | "opponent") {
        return createMockCommand({
          level: 0,
          cost: 0,
          effects: [
            {
              type: "command",
              activation: { timing: ["main"] },
              directives: [
                {
                  action: {
                    action: "dealDamage",
                    amount: 1,
                    target: { owner, cardType: "unit", count: 1 },
                  },
                },
              ],
              sourceText: "Choose a Unit. Deal 1 damage to it.",
            },
          ],
        });
      }
      const hit = ping("opponent");
      const game = GundamTestEngine.create(
        { play: [enemy], hand: [hit], deck: 5 },
        {
          play: [
            { card: st11Acguy002, exhausted: rested },
            { card: friend, exhausted: true },
          ],
          deck: 5,
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const [source, id] = op.getCardsInZone("battleArea");
      return { p, op, game, enemy, friend, source: source!, id: id!, hit };
    }
    function effect({ p, op, id, hit }: ReturnType<typeof setup>, target = id) {
      expectSuccess(p.playCommand(hit));
      expectSuccess(p.resolveEffect({ targets: [target] }));
      return op.getDamage(target);
    }
    it("prevents enemy effect damage to itself", () => {
      const state = setup();
      const { source, op } = state;
      effect(state, source);
      expect(op.getCardZone(st11Acguy002)).toBe(`battleArea:${PLAYER_TWO}`);
      expect(op.getDamage(st11Acguy002)).toBe(0);
    });
    it.each([1, 2])("prevents enemy effect damage to a %i HP Marine Unit", (hp) => {
      const state = setup({ hp });
      const { op, friend } = state;
      expect(effect(state)).toBe(0);
      expect(op.getCardZone(friend)).toBe(`battleArea:${PLAYER_TWO}`);
    });
    it.each([{ hp: 3 }, { rested: false }, { marine: false }])(
      "allows enemy effect damage with %j",
      (options) => {
        expect(effect(setup(options))).toBe(1);
      },
    );
    it("does not prevent battle damage", () => {
      const { op, p, enemy, friend, id } = setup();
      expectSuccess(p.enterBattle(enemy, id));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(op.getDamage(friend)).toBe(1);
    });
    it.each(["friendly", "opponent"] as const)("allows %s damage on its own turn", (owner) => {
      const friend = createMockUnit({ traits: ["marine"], hp: 2 });
      const hit = createMockCommand({
        level: 0,
        cost: 0,
        effects: [
          {
            type: "command",
            activation: { timing: owner === "friendly" ? ["main"] : ["action"] },
            directives: [
              {
                action: {
                  action: "dealDamage",
                  amount: 1,
                  target: { owner, cardType: "unit", count: 1 },
                },
              },
            ],
            sourceText: "Choose a Unit. Deal 1 damage to it.",
          },
        ],
      });
      const game = GundamTestEngine.create(
        {
          play: [{ card: st11Acguy002, exhausted: true }, friend],
          hand: owner === "friendly" ? [hit] : [],
          deck: 5,
        },
        { hand: owner === "opponent" ? [hit] : [], deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const id = p.getCardsInZone("battleArea")[1]!;
      if (owner === "opponent") {
        expectSuccess(p.enterBattle(friend, "direct"));
        expectSuccess(op.passBlock());
        expectSuccess(op.playCommand(hit, { targets: [id] }));
      } else expectSuccess(p.playCommand(hit, { targets: [id] }));
      expect(p.getDamage(id)).toBe(1);
    });
  });
});
