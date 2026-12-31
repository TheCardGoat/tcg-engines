import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockCommand,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06ReginlazeJulia037 } from "./037-reginlaze-julia.ts";

/** @behavioral-proof complete */
describe("Reginlaze Julia (GD06-037)", () => {
  describePlayLimits(gd06ReginlazeJulia037, 6, 4);

  // No selection in either continuous ability. Recheck the battle on each state change.
  describe("During your turn, while this Unit is battling a damaged enemy Unit, it gains<First Strike>.", () => {
    function battle(damage: number) {
      const heal = createMockCommand({
        level: 0,
        cost: 0,
        effects: [
          {
            type: "command",
            activation: { timing: ["action"] },
            sourceText: "Heal a Unit.",
            directives: [
              {
                action: {
                  action: "recoverHP",
                  amount: 1,
                  target: { owner: "friendly", cardType: "unit", count: 1 },
                },
              },
            ],
          },
        ],
      });
      const defender = createMockUnit({ ap: 4, hp: 4 });
      const game = GundamTestEngine.create(
        { play: [gd06ReginlazeJulia037] },
        { play: [{ card: defender, exhausted: true, damage }], hand: [heal] },
      );
      const p1 = game.asPlayer(PLAYER_ONE),
        p2 = game.asPlayer(PLAYER_TWO),
        target = p2.getCardsInZone("battleArea")[0]!;
      expect(p1.getVisibleCard(gd06ReginlazeJulia037)?.keywords).toEqual([]);
      expectSuccess(p1.enterBattle(gd06ReginlazeJulia037, target));
      expectSuccess(p2.passBlock());
      return { p1, p2, defender, heal, target };
    }
    it("destroys the damaged Unit before it can return damage", () => {
      const { p1, p2, defender } = battle(1);
      expect(p1.getVisibleCard(gd06ReginlazeJulia037)?.keywords).toContain("FirstStrike");
      expectSuccess(p2.passBattleAction());
      expectSuccess(p1.passBattleAction());
      expect(p2.getCardZone(defender)).toBe(`trash:${PLAYER_TWO}`);
      expect(p1.getCardZone(gd06ReginlazeJulia037)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(p1.getDamage(gd06ReginlazeJulia037)).toBe(0);
      expect(p1.getVisibleCard(gd06ReginlazeJulia037)?.keywords).toEqual([]);
    });
    it("trades with an undamaged Unit", () => {
      const { p1, p2, defender } = battle(0);
      expect(p1.getVisibleCard(gd06ReginlazeJulia037)?.keywords).toEqual([]);
      expectSuccess(p2.passBattleAction());
      expectSuccess(p1.passBattleAction());
      expect(p2.getCardZone(defender)).toBe(`trash:${PLAYER_TWO}`);
      expect(p1.getCardZone(gd06ReginlazeJulia037)).toBe(`trash:${PLAYER_ONE}`);
    });
    it("loses First Strike if the defender heals during the Action Step (Q509)", () => {
      const { p1, p2, heal, target } = battle(1);
      expect(p1.getVisibleCard(gd06ReginlazeJulia037)?.keywords).toContain("FirstStrike");
      expectSuccess(p2.playCommand(heal));
      expectSuccess(p2.resolveEffect({ targets: [target] }));
      expect(p2.getDamage(target)).toBe(0);
      expect(p1.getVisibleCard(gd06ReginlazeJulia037)?.keywords).toEqual([]);
      expectSuccess(p1.passBattleAction());
      expectSuccess(p2.passBattleAction());
      expect(p1.getCardZone(gd06ReginlazeJulia037)).toBe(`trash:${PLAYER_ONE}`);
      expect(p2.getCardZone(target)).toBe(`trash:${PLAYER_TWO}`);
    });
    it("does not gain First Strike when defending against a damaged enemy", () => {
      const attacker = createMockUnit({ hp: 4, ap: 4 });
      const game = GundamTestEngine.create(
        { play: [{ card: attacker, damage: 1 }] },
        { play: [{ card: gd06ReginlazeJulia037, exhausted: true }] },
      );
      const p1 = game.asPlayer(PLAYER_ONE),
        p2 = game.asPlayer(PLAYER_TWO);
      expectSuccess(p1.enterBattle(attacker, p2.getCardsInZone("battleArea")[0]!));
      expect(p2.getVisibleCard(gd06ReginlazeJulia037)?.keywords).toEqual([]);
      expectSuccess(p2.passBlock());
      expectSuccess(p2.passBattleAction());
      expectSuccess(p1.passBattleAction());
      expect(p2.getCardZone(gd06ReginlazeJulia037)).toBe(`trash:${PLAYER_TWO}`);
    });
  });
  describe("【During Pair】Enemy Units can't be set as active by enemy effects.", () => {
    function ready(paired: boolean, source: "friendly" | "enemy", target: "friendly" | "enemy") {
      const pilot = createMockPilot({ name: "Other Pilot" });
      const enemy = createMockUnit({ hp: 5 }),
        ally = createMockUnit({ hp: 5 });
      const command = createMockCommand({
        level: 0,
        cost: 0,
        effects: [
          {
            type: "command",
            activation: { timing: ["action"] },
            sourceText: "Ready the selected Unit.",
            directives: [
              {
                action: {
                  action: "setActive",
                  target: {
                    owner: source === target ? "friendly" : "opponent",
                    cardType: "unit",
                    count: 1,
                  },
                },
              },
            ],
          },
        ],
      });
      const engine = GundamTestEngine.create(
        {
          play: [{ card: ally, exhausted: true }],
          hand: [gd06ReginlazeJulia037, pilot, ...(source === "friendly" ? [command] : [])],
          resourceArea: activeResources(6),
          deck: 4,
        },
        {
          play: [{ card: enemy, exhausted: true }],
          hand: source === "enemy" ? [command] : [],
          deck: 4,
        },
      );
      const p1 = engine.asPlayer(PLAYER_ONE),
        p2 = engine.asPlayer(PLAYER_TWO);
      expectSuccess(p1.deployUnit(gd06ReginlazeJulia037));
      expect(p1.getCardZone(gd06ReginlazeJulia037)).toBe(`battleArea:${PLAYER_ONE}`);
      if (paired) expectSuccess(p1.assignPilot(pilot, gd06ReginlazeJulia037));
      expectSuccess(p1.passPhase());
      const controller = source === "enemy" ? p2 : p1,
        owner = target === "enemy" ? p2 : p1;
      const id = owner.getCardsInZone("battleArea")[0]!;
      if (source === "friendly") expectSuccess(p2.passActionStep());
      expectSuccess(controller.playCommand(command));
      expectSuccess(controller.resolveEffect({ targets: [id] }));
      return { engine, p1, p2, enemy, rested: owner.isExhausted(id) };
    }
    it("prevents the opponent from readying its own Unit even with an unlinked Pilot", () => {
      expect(ready(true, "enemy", "enemy").rested).toBe(true);
    });
    it("allows its controller to ready an enemy Unit", () =>
      expect(ready(true, "friendly", "enemy").rested).toBe(false));
    it("does not prevent the enemy from readying a friendly Unit", () =>
      expect(ready(true, "enemy", "friendly").rested).toBe(false));
    it("does not apply before pairing", () =>
      expect(ready(false, "enemy", "enemy").rested).toBe(false));
    it("allows the normal Active Step to ready enemy Units", () => {
      const { p1, p2, enemy, rested } = ready(true, "enemy", "enemy");
      expect(rested).toBe(true);
      expectSuccess(p1.passActionStep());
      expectSuccess(p2.passActionStep());
      expect(p2.isExhausted(enemy)).toBe(false);
    });
  });
});
