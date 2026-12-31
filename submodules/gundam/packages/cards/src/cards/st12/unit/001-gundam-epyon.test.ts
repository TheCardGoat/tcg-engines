import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockBase,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import {
  resolveUnitBattle,
  passTurnThroughPublicMoves,
} from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st12GundamEpyon001 } from "./001-gundam-epyon.ts";

/** @behavioral-proof complete */
describe("Gundam Epyon (ST12-001)", () => {
  describePlayLimits(st12GundamEpyon001, 7, 6);
  describe("【During Pair･Lv.5 or Higher Pilot】【Once per Turn】During your turn, when this Unit destroys an enemy Unit with damage, deal 2 damage to all enemy Units with 5 or less AP.", () => {
    it.each([
      { level: 5, trade: true, hit: true },
      { level: 5, hit: true },
      { level: 6, hit: true },
      { level: 4, hit: false },
      { level: 0, hit: false },
      { level: 5, other: true, hit: false },
      { level: 5, survive: true, hit: false },
    ])(
      "Q436 snapshots a level 5+ Pilot on destruction before either Unit leaves play (%o)",
      (input) => {
        const pilot = createMockPilot({ level: input.level, cost: 0, apBonus: 0, hpBonus: 0 });
        const game = GundamTestEngine.create(
          {
            play: [st12GundamEpyon001, createMockUnit({ ap: 5, hp: 6 })],
            hand: [pilot],
            resourceArea: activeResources(6),
          },
          {
            play: [
              {
                card: createMockUnit({ ap: input.trade ? 5 : 1, hp: input.survive ? 6 : 5 }),
                exhausted: true,
              },
              ...[4, 5, 6].map((ap) => createMockUnit({ ap, hp: 6 })),
            ],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = p.getCardsInZone("battleArea"),
          targets = op.getCardsInZone("battleArea");
        if (input.level) expectSuccess(p.assignPilot(pilot, st12GundamEpyon001));
        resolveUnitBattle(game, PLAYER_ONE, ids[input.other ? 1 : 0]!, targets[0]!);
        if (input.trade) expect(p.getCardZone(st12GundamEpyon001)).toBe(`trash:${PLAYER_ONE}`);
        expect(targets.slice(1).map((id) => op.getDamage(id))).toEqual(
          input.hit ? [2, 2, 0] : [0, 0, 0],
        );
        expect(p.getDamage(ids[1]!)).toBe(input.other ? 1 : 0);
      },
    );
    function damagePilot() {
      return createMockPilot({
        cost: 0,
        level: 5,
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
            sourceText: "【Activate·Main】Choose 1 enemy Unit. Deal 1 damage to it.",
          },
        ],
      });
    }
    it("Q437 lethal effect damage triggers once even when the resulting damage destroys two Units", () => {
      const pilot = damagePilot();
      const game = GundamTestEngine.create(
        {
          play: [st12GundamEpyon001],
          hand: [pilot],
          resourceArea: activeResources(5),
        },
        { play: [1, 2, 2, 7].map((hp) => createMockUnit({ hp, ap: 3 })) },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const targets = op.getCardsInZone("battleArea");
      expectSuccess(p.assignPilot(pilot, st12GundamEpyon001));
      expectSuccess(p.activateAbility(pilot, 0));
      chooseSingleTarget(p, op, targets, targets[0]!);
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expect(op.getCardsInZone("battleArea")).toEqual([targets[3]]);
      expect(op.getDamage(targets[3]!)).toBe(2);
    });

    it("shares one use between battle and effect damage, then resets on the next turn", () => {
      const pilot = damagePilot();
      const game = GundamTestEngine.create(
        { play: [st12GundamEpyon001], hand: [pilot], resourceArea: activeResources(5), deck: 6 },
        {
          play: [
            { card: createMockUnit({ ap: 1, hp: 3 }), exhausted: true },
            createMockUnit({ ap: 1, hp: 3 }),
            createMockUnit({ ap: 6, hp: 1 }),
            createMockUnit({ ap: 5, hp: 8 }),
          ],
          deck: 6,
        },
      );
      const p = game.asPlayer(PLAYER_ONE);
      const op = game.asPlayer(PLAYER_TWO);
      const source = p.getCardsInZone("battleArea")[0]!;
      const [battle, damaged, next, survivor] = op.getCardsInZone("battleArea");
      expectSuccess(p.assignPilot(pilot, source));
      resolveUnitBattle(game, PLAYER_ONE, source, battle!);
      expect(op.getDamage(survivor!)).toBe(2);
      expectSuccess(p.activateAbility(pilot, 0));
      chooseSingleTarget(p, op, [damaged!, next!, survivor!], damaged!);
      expect(op.getCardZone(damaged!)).toBe(`trash:${PLAYER_TWO}`);
      expect(op.getDamage(survivor!)).toBe(2);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      const before = op.getDamage(survivor!);
      expectSuccess(p.activateAbility(pilot, 0));
      chooseSingleTarget(p, op, [next!, survivor!], next!);
      expect(op.getCardZone(next!)).toBe(`trash:${PLAYER_TWO}`);
      expect(op.getDamage(survivor!)).toBe(before + 2);
    });

    it("each paired Epyon can trigger independently in the same turn (CR 13-2-13-2)", () => {
      const pilots = [damagePilot(), damagePilot()];
      const game = GundamTestEngine.create(
        {
          play: [st12GundamEpyon001, st12GundamEpyon001],
          hand: pilots,
          resourceArea: activeResources(5),
        },
        {
          play: [
            createMockUnit({ hp: 1, ap: 6 }),
            createMockUnit({ hp: 1, ap: 6 }),
            createMockUnit({ hp: 6, ap: 5 }),
          ],
        },
      );
      const p = game.asPlayer(PLAYER_ONE);
      const op = game.asPlayer(PLAYER_TWO);
      const units = p.getCardsInZone("battleArea");
      const ids = p.getHand();
      const targets = op.getCardsInZone("battleArea");
      for (const i of [0, 1]) {
        expectSuccess(p.assignPilot(ids[i]!, units[i]!));
        expectSuccess(p.activateAbility(ids[i]!, 0));
        chooseSingleTarget(p, op, targets.slice(i), targets[i]!);
        expect(op.getDamage(targets[2]!)).toBe(2 * (i + 1));
      }
    });
  });
  describe("【Deploy】Choose 1 enemy Base. Deal 5 damage to it.", () => {
    it("deals exactly 5 to the enemy Base and never to a friendly Base", () => {
      const base = () => createMockBase({ hp: 6 });
      const game = GundamTestEngine.create(
        { baseSection: [base()], resourceArea: activeResources(7), hand: [st12GundamEpyon001] },
        { baseSection: [base()], play: [createMockUnit()] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const enemy = op.getCardsInZone("baseSection")[0]!,
        own = p.getCardsInZone("baseSection")[0]!;
      expectSuccess(p.deployUnit(st12GundamEpyon001));
      chooseSingleTarget(p, op, [enemy], enemy, [own, op.getCardsInZone("battleArea")[0]!]);
      expect(op.getDamage(enemy)).toBe(5);
      expect(p.getDamage(own)).toBe(0);
    });
  });
});
