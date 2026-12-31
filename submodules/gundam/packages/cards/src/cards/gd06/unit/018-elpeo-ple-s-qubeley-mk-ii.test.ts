import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockBase,
  createMockCommand,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { expectBreachAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { gd06ElpeoPleSQubeleyMk018 } from "./018-elpeo-ple-s-qubeley-mk-ii.ts";

/** @behavioral-proof complete */
describe("Elpeo Ple's Qubeley Mk-\u2161 (GD06-018)", () => {
  describePlayLimits(gd06ElpeoPleSQubeleyMk018, 3, 2);
  describe("<Breach 1> (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)", () => {
    it("deals 1 to an enemy Base after destroying an enemy Unit", () =>
      expectBreachAbility(gd06ElpeoPleSQubeleyMk018, 1));
  });
  describe("【During Pair】【Activate･Action】【Once per Turn】Choose 1 of your (Neo Zeon)/(Long-Range Weapon) Units or 1 of your (Neo Zeon) Bases. During this battle, battle damage this Unit would receive is dealt to that Unit/Base instead.", () => {
    function prepare({
      paired = true,
      baseTrait = "neo zeon",
      hp = 6,
      cycle = false,
      firstStrike = false,
      blocked = false,
    } = {}) {
      const incoming = createMockUnit({
        ap: 2,
        hp: 10,
        traits: ["neo zeon"],
        keywordEffects: [
          ...(firstStrike ? [{ keyword: "FirstStrike" as const }] : []),
          ...(blocked ? [{ keyword: "Blocker" as const }] : []),
        ],
      });
      const pilots = Array.from({ length: cycle ? 2 : 1 }, () =>
        createMockPilot({ cost: 0, level: 0 }),
      );
      const game = GundamTestEngine.create(
        {
          hand: pilots,
          deck: 6,
          resourceArea: activeResources(3),
          play: [
            gd06ElpeoPleSQubeleyMk018,
            cycle ? gd06ElpeoPleSQubeleyMk018 : createMockUnit({ traits: ["neo zeon"], hp }),
            createMockUnit({
              traits: ["long-range weapon"],
              hp,
              effects: [
                {
                  type: "triggered",
                  activation: {
                    timing: ["onBattleDamageReceived"],
                    conditions: [{ type: "eventCardIsSelf" }],
                  },
                  directives: [{ action: { action: "draw", count: 1 } }],
                  sourceText: "When this Unit receives battle damage, draw 1.",
                },
              ],
            }),
            createMockUnit({ traits: ["zeon"], hp }),
          ],
          baseSection: [createMockBase({ traits: [baseTrait], hp })],
          trash: [
            createMockUnit({ traits: ["neo zeon"] }),
            createMockBase({ traits: ["neo zeon"] }),
          ],
        },
        {
          play: [{ card: incoming, exhausted: !blocked }],
          baseSection: [createMockBase({ traits: ["neo zeon"], hp: 8 })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const own = p.getCardsInZone("battleArea"),
        source = own[0]!,
        neo = own[1]!,
        long = own[2]!,
        other = own[3]!,
        base = p.getCardsInZone("baseSection")[0]!,
        enemy = op.getCardsInZone("battleArea")[0]!;
      if (paired)
        for (const [i, pilot] of pilots.entries()) expectSuccess(p.assignPilot(pilot, own[i]!));
      expectSuccess(p.enterBattle(source, blocked ? "direct" : enemy));
      if (blocked) expectSuccess(op.declareBlock(enemy));
      else expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      const redirect = (from: string, to: string) => p.activateAbility(from, 0, { targets: [to] });
      const finish = () => {
        expectSuccess(op.passBattleAction());
        expectFailure(redirect(source, base));
        expectSuccess(p.passBattleAction());
      };
      return { p, op, source, neo, long, other, base, enemy, redirect, finish };
    }
    it.each(["neo", "long", "base", "source"] as const)(
      "Q493 transfers battle damage to the chosen %s",
      (key) => {
        const state = prepare(),
          { p, op, source, neo, long, base, enemy, redirect, finish } = state;
        expectSuccess(redirect(source, state[key]));
        finish();
        for (const id of [source, neo, long, base])
          expect(p.getDamage(id)).toBe(id === state[key] ? 2 : 0);
        expect(op.getDamage(enemy)).toBe(4);
        expect(p.getHand()).toHaveLength(key === "long" ? 1 : 0);
      },
    );

    it.each(["base", "unit", "surviving Unit"] as const)(
      "expires after one battle and applies Breach only for a destroyed Unit (target %s)",
      (kind) => {
        const pilot = createMockPilot({ cost: 0, level: 0 });
        const game = GundamTestEngine.create(
          {
            play: [
              { card: gd06ElpeoPleSQubeleyMk018, exhausted: true },
              createMockUnit({ traits: ["neo zeon"], hp: kind === "surviving Unit" ? 5 : 2 }),
            ],
            baseSection: [createMockBase({ hp: kind === "base" ? 2 : 5, traits: ["neo zeon"] })],
            hand: [pilot],
            deck: 6,
            shieldArea: [createMockCommand()],
          },
          {
            play: [
              createMockUnit({ ap: 2, hp: 8, keywordEffects: [{ keyword: "Breach", value: 1 }] }),
              createMockUnit({ ap: 2, hp: 8 }),
            ],
            deck: 6,
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const [first, second] = op.getCardsInZone("battleArea");
        const source = p.getCardsInZone("battleArea")[0]!,
          unit = p.getCardsInZone("battleArea")[1]!,
          base = p.getCardsInZone("baseSection")[0]!;
        expectSuccess(p.assignPilot(pilot, source));
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        expectSuccess(op.enterBattle(first!, source));
        expectSuccess(p.passBlock());
        const chosen = kind === "base" ? base : unit;
        expectSuccess(p.activateAbility(source, 0, { targets: [chosen] }));
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
        expect(p.getDamage(source)).toBe(0);
        if (kind === "surviving Unit") {
          expect(p.getDamage(unit)).toBe(2);
          expect(p.getDamage(base)).toBe(0);
        } else expect(p.getCardsInZone("trash")).toContain(chosen);
        expect(p.getCardsInZone("shieldArea")).toHaveLength(1);
        if (kind === "unit") expect(p.getDamage(base)).toBe(1);
        expectSuccess(op.enterBattle(second!, source));
        expectSuccess(p.passBlock());
        expectFailure(p.activateAbility(source, 0, { targets: [kind === "base" ? unit : base] }));
        expectSuccess(p.passBattleAction());
        expectSuccess(op.passBattleAction());
        expect(p.getDamage(source)).toBe(2);
        if (kind === "surviving Unit") expect(p.getDamage(unit)).toBe(2);
        expect(p.getCardsInZone("battleArea")).toContain(source);
      },
    );
    it("requires a Pilot and refuses an activation in Main", () => {
      const { source, base, redirect } = prepare({ paired: false });
      expectFailure(redirect(source, base));
      const pilot = createMockPilot({ cost: 0, level: 0 });
      const p = GundamTestEngine.create({
        play: [gd06ElpeoPleSQubeleyMk018],
        hand: [pilot],
      }).asPlayer(PLAYER_ONE);
      expectSuccess(p.assignPilot(pilot, gd06ElpeoPleSQubeleyMk018));
      expectFailure(
        p.activateAbility(gd06ElpeoPleSQubeleyMk018, 0, {
          targets: p.getCardsInZone("battleArea"),
        }),
      );
    });
    it("rejects a Long-Range Weapon Base, a Zeon Unit, enemies and discarded cards", () => {
      const { p, op, source, other, neo, base, enemy, redirect } = prepare({
        baseTrait: "long-range weapon",
      });
      for (const id of [
        other,
        base,
        enemy,
        ...op.getCardsInZone("baseSection"),
        ...p.getCardsInZone("trash"),
      ]) {
        expectFailure(redirect(source, id));
      }
      expectFailure(p.activateAbility(source, 0, { targets: [source, neo] }));
      expectSuccess(redirect(source, neo));
    });
    it.each([true, false])("Q494 applies each transfer once (cycle %s)", (cycle) => {
      const { p, op, source, neo, base, redirect, finish } = prepare({ cycle: true });
      expectSuccess(redirect(source, neo));
      expectSuccess(op.passBattleAction());
      expectSuccess(redirect(neo, cycle ? source : base));
      finish();
      expect([source, neo, base].map((id) => p.getDamage(id))).toEqual(
        cycle ? [2, 0, 0] : [0, 0, 2],
      );
    });
    it.each([
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ] as const)(
      "checks the recipient for lethal damage (first strike %s, blocked %s)",
      (firstStrike, blocked) => {
        for (const key of ["base", "neo"] as const) {
          const state = prepare({ hp: 2, firstStrike, blocked }),
            { p, op, source, enemy, redirect, finish } = state;
          expectSuccess(redirect(source, state[key]));
          finish();
          expect(p.getCardsInZone("trash")).toContain(state[key]);
          expect(p.getCardsInZone("battleArea")).toContain(source);
          expect(p.getDamage(source)).toBe(0);
          expect(op.getDamage(enemy)).toBe(4);
        }
      },
    );
  });
});
