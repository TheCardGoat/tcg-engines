import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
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
  expectSuccess,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06DuoMaxwell098 } from "./098-duo-maxwell.ts";

/** @behavioral-proof complete */
describe("Duo Maxwell (GD06-098)", () => {
  describePlayLimits(gd06DuoMaxwell098, 4, 1);
  describePilotBurst(gd06DuoMaxwell098);
  describe("【During Link】While this Unit is rested, friendly Bases can't receive damage from enemy Units whose Lv. are equal to or lower than this Unit.", () => {
    function setup({ level = 6, link = true, rested = true } = {}) {
      const base = createMockBase({ hp: 7 });
      const host = createMockUnit({ level: 6, linkCondition: link ? "[Duo Maxwell]" : "[Other]" });
      const enemy = createMockUnit({
        level,
        ap: 2,
        hp: 3,
        effects: [
          {
            type: "activated",
            activation: { timing: ["activate:main"] },
            directives: [
              {
                action: {
                  action: "dealDamage",
                  amount: 2,
                  target: { owner: "opponent", cardType: "base", zone: "baseSection", count: 1 },
                },
              },
            ],
            sourceText: "Choose an enemy Base. Deal 2 damage to it.",
          },
        ],
      });
      const command = createMockCommand({
        level: 1,
        cost: 0,
        effects: [
          {
            type: "command",
            activation: { timing: ["main"] },
            directives: [
              {
                action: {
                  action: "dealDamage",
                  amount: 2,
                  target: { owner: "opponent", cardType: "base", zone: "baseSection", count: 1 },
                },
              },
            ],
            sourceText: "Choose an enemy Base. Deal 2 damage to it.",
          },
        ],
      });
      const game = GundamTestEngine.create(
        {
          play: [{ card: host, exhausted: rested }],
          baseSection: [base],
          hand: [gd06DuoMaxwell098],
          resourceArea: [...activeResources(1), ...restedResources(3)],
          deck: 5,
        },
        { play: [enemy], hand: [command], deck: 5, resourceArea: activeResources(1) },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.assignPilot(gd06DuoMaxwell098, host));
      expect(p.isExhausted(host)).toBe(rested);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      const id = p.getCardsInZone("baseSection")[0]!;
      function attack() {
        expectSuccess(op.enterBattle(enemy, "direct"));
        expectSuccess(p.passBlock());
        expectSuccess(p.passBattleAction());
        expectSuccess(op.passBattleAction());
        return p.getDamage(base);
      }
      function effect() {
        expectSuccess(op.activateAbility(enemy, 0, { targets: [id] }));
        return p.getDamage(base);
      }
      return { p, op, id, base, host, command, enemy, attack, effect };
    }
    it.each([1, 5, 6])(
      "Q536 blocks battle damage from a level %i enemy when the linked level 6 host is rested",
      (level) => {
        expect(setup({ level }).attack()).toBe(0);
      },
    );
    it.each([5, 6])("also blocks enemy level %i Unit effect damage", (level) => {
      expect(setup({ level }).effect()).toBe(0);
    });
    it.each([{ level: 7 }, { link: false }, { rested: false }])(
      "allows both kinds of damage when an activation condition fails %j",
      (options) => {
        expect(setup(options).attack()).toBe(2);
        expect(setup(options).effect()).toBe(2);
      },
    );
    it("does not prevent damage from a lower level Command", () => {
      const { op, p, base, command, id } = setup();
      expectSuccess(op.playCommand(command, { targets: [id] }));
      expect(p.getDamage(base)).toBe(2);
    });
    it("protects the Base only, never the paired Unit itself", () => {
      const { p, op, enemy, host } = setup();
      const id = p.getCardsInZone("battleArea")[0]!;
      expectSuccess(op.enterBattle(enemy, id));
      expectSuccess(p.passBlock());
      expectSuccess(p.passBattleAction());
      expectSuccess(op.passBattleAction());
      expect(p.getDamage(host)).toBe(2);
    });
  });
});
