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
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { expectPrivateLook, inspectionBase } from "../../../test-helpers/deck-look-test-helpers.ts";
import { st14FullArmorUnicornGundamDestroyMode006 } from "./006-full-armor-unicorn-gundam-destroy-mode.ts";

/** @behavioral-proof complete */
describe("Full Armor Unicorn Gundam (Destroy Mode) (ST14-006)", () => {
  describePlayLimits(st14FullArmorUnicornGundamDestroyMode006, 8, 6);
  describe("【Deploy】Look at the top 3 cards of your deck. You may reveal a number of cards equal to the number of enemy players among them and add them to your hand. Return the remaining cards randomly to the bottom of your deck.", () => {
    function deploy() {
      const game = GundamTestEngine.create(
        {
          hand: [st14FullArmorUnicornGundamDestroyMode006],
          baseSection: [inspectionBase()],
          resourceArea: [...activeResources(6), ...restedResources(2)],
          deck: [createMockUnit(), createMockBase(), createMockPilot(), createMockCommand()],
        },
        { deck: 4 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployUnit(st14FullArmorUnicornGundamDestroyMode006));
      return { p, op, ...expectPrivateLook(p, op, 3) };
    }
    it.each([0, 1, 2])("in a two-player game takes one card of any type, choice %i", (i) => {
      const { p, size, prompt, randomBottom } = deploy();
      expect(prompt.legalTutorCardIds).toEqual(prompt.revealedCardIds);
      const id = prompt.revealedCardIds[i]!;
      randomBottom(id);
      expect(p.getHand()).toEqual([id]);
      expect(p.deckCount()).toBe(size - 1);
    });
    it("Q467 requires the look and permits adding nothing", () => {
      const check = deploy();
      check.rejectInvalid();
      expectFailure(check.select("outside-look"), "INVALID_DECK_LOOK_TUTOR");
      check.randomBottom();
      expect(check.p.getHand()).toHaveLength(0);
    });
  });
  describe("【During Pair】【Once per Turn】When this Unit would receive battle damage from an enemy Unit with AP equal to or less than it, it doesn't receive that damage.", () => {
    function setup(paired = true) {
      const pilot = createMockPilot({
        name: "Not a Link",
        level: 0,
        cost: 0,
        apBonus: 1,
        hpBonus: 1,
      });
      const attackers = [0, 1, 3, 4, 5].map((ap) => createMockUnit({ ap, hp: 8 }));
      const target = createMockUnit({ ap: 2, hp: 7 });
      const hit = createMockCommand({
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
                  target: { owner: "opponent", cardType: "unit", count: 1 },
                },
              },
            ],
            sourceText: "Choose an enemy Unit. Deal 1 damage to it.",
          },
        ],
      });
      const game = GundamTestEngine.create(
        {
          play: [st14FullArmorUnicornGundamDestroyMode006],
          hand: [pilot],
          deck: 6,
          resourceArea: activeResources(1),
        },
        { play: [...attackers, { card: target, exhausted: true }], hand: [hit], deck: 6 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      if (paired) expectSuccess(p.assignPilot(pilot, st14FullArmorUnicornGundamDestroyMode006));
      const id = p.getCardsInZone("battleArea")[0]!;
      expectSuccess(p.enterBattle(id, op.getCardsInZone("battleArea").at(-1)!));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      const ownDamage = p.getDamage(id);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      function attack(ap: number) {
        const attacker = attackers.find((a) => a.ap === ap)!;
        expectSuccess(op.enterBattle(attacker, id));
        expectSuccess(p.passBlock());
        expectSuccess(p.passBattleAction());
        expectSuccess(op.passBattleAction());
        return p.getDamage(id);
      }
      return { p, op, attack, ownDamage, id, hit };
    }
    it("prevents counter-damage and refreshes on the opponent's turn for equal AP including the Pilot bonus", () => {
      const { ownDamage, attack } = setup();
      expect(ownDamage).toBe(0);
      expect(attack(4)).toBe(0);
      expect(attack(1)).toBe(1);
    });
    it("prevents only the first matching battle damage, including lower AP", () => {
      const { attack } = setup();
      expect(attack(3)).toBe(0);
      expect(attack(4)).toBe(4);
    });
    it("does not prevent higher AP and retains its protection for a later eligible attack", () => {
      const { attack } = setup();
      expect(attack(5)).toBe(5);
      expect(attack(1)).toBe(5);
    });
    it("neither zero damage nor effect damage consumes battle protection", () => {
      const { op, hit, id, attack } = setup();
      expectSuccess(op.playCommand(hit, { targets: [id] }));
      expect(attack(0)).toBe(1);
      expect(attack(1)).toBe(1);
      expect(attack(3)).toBe(4);
    });
    it("takes ordinary battle damage when unpaired", () => {
      const { ownDamage, attack } = setup(false);
      expect(ownDamage).toBe(2);
      expect(attack(3)).toBe(5);
    });
  });
});
