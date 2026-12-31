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
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st11Shamblo006 } from "./006-shamblo.ts";

/** @behavioral-proof complete */
describe("Shamblo (ST11-006)", () => {
  describePlayLimits(st11Shamblo006, 6, 5);
  describe("If another friendly (Marine) Unit is in play at the start of your opponent's turn, during this turn, when a friendly shield area card receives enemy effect damage, reduce it by 5.", () => {
    function board({ marine = true, base = true, breach = 5, damage = 6 } = {}) {
      const wall = createMockBase({ hp: 20 });
      const ally = createMockUnit({ traits: marine ? ["marine"] : ["zeon"], ap: 0, hp: 1 });
      const attacker = createMockUnit({
        traits: ["marine"],
        ap: 5,
        hp: 7,
        keywordEffects: [{ keyword: "Breach", value: breach }],
      });
      const hit = () =>
        createMockCommand({
          level: 0,
          cost: 0,
          effects: [
            {
              type: "command",
              activation: { timing: ["main"] },
              directives: [
                { action: { action: "dealDamageToFirstOpponentShield", amount: damage } },
              ],
              sourceText: `【Main】Deal ${damage} damage to the first card in the enemy shield area.`,
            },
          ],
        });
      const game = GundamTestEngine.create(
        {
          play: [
            { card: st11Shamblo006, exhausted: true },
            { card: ally, exhausted: true },
          ],
          baseSection: base ? [wall] : [],
          deck: 5,
          shieldArea: [createMockUnit(), createMockUnit(), createMockUnit()],
        },
        {
          play: [attacker, createMockUnit({ ap: 3 })],
          deck: 5,
          resourceArea: activeResources(1),
          hand: [hit(), hit()],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      const attacks = op.getCardsInZone("battleArea"),
        targets = p.getCardsInZone("battleArea");
      const command = () => expectSuccess(op.playCommand(op.getHand()[0]!));
      return { game, p, op, targets, attacks, wall, command };
    }
    it.each([
      { marine: true, base: true, breach: 5, expected: 0 },
      { marine: true, base: true, breach: 6, expected: 1 },
      { marine: false, base: true, breach: 5, expected: 5 },
      { marine: true, base: false, breach: 5, expected: 0 },
      { marine: true, base: false, breach: 6, expected: 1 },
      { marine: false, base: false, breach: 5, expected: 1 },
    ])(
      "Q430–431 protects the first card from Breach, including when the other Marine dies (%o)",
      (input) => {
        const { game, p, targets, attacks, wall } = board(input);
        resolveUnitBattle(game, PLAYER_TWO, attacks[0]!, targets[1]!);
        expect(p.getCardZone(targets[1]!)).toBe(`trash:${PLAYER_ONE}`);
        expect(input.base ? p.getDamage(wall) : 3 - p.shieldCount()).toBe(input.expected);
      },
    );
    it("reduces each enemy effect by five and never reduces a direct battle hit", () => {
      const { game, p, attacks, wall, command } = board();
      command();
      command();
      expect(p.getDamage(wall)).toBe(2);
      restUnitsByAttackingDirectly(game, PLAYER_TWO, [attacks[1]!]);
      expect(p.getDamage(wall)).toBe(5);
    });

    it("keeps the protection granted to the player even if Shamblo itself leaves during the turn", () => {
      const { game, p, targets, attacks, wall, command } = board({ breach: 6 });
      resolveUnitBattle(game, PLAYER_TWO, attacks[0]!, targets[0]!);
      expect(p.getCardZone(targets[0]!)).toBe(`trash:${PLAYER_ONE}`);
      expect(p.getDamage(wall)).toBe(1);
      command();
      expect(p.getDamage(wall)).toBe(2);
    });
    it("does not count Shamblo itself or an enemy Marine", () => {
      const { p, wall, command } = board({ marine: false });
      command();
      expect(p.getDamage(wall)).toBe(6);
    });
    it("checks again on the next enemy turn when the other Marine has left", () => {
      const { game, p, targets, attacks, wall, command } = board();
      resolveUnitBattle(game, PLAYER_TWO, attacks[0]!, targets[1]!);
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      command();
      expect(p.getDamage(wall)).toBe(6);
    });
  });
  describe("【Deploy】Choose 1 (Marine) Unit card from your trash. Add it to your hand.", () => {
    it("returns one friendly Marine Unit card, excluding Pilots and the enemy trash", () => {
      const marine = () => createMockUnit({ traits: ["marine"] });
      const game = GundamTestEngine.create(
        {
          hand: [st11Shamblo006],
          resourceArea: activeResources(6),
          trash: [
            marine(),
            marine(),
            createMockPilot({ traits: ["marine"] }),
            createMockUnit({ traits: ["zeon"] }),
          ],
        },
        { trash: [marine()] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getCardsInZone("trash");
      expectSuccess(p.deployUnit(st11Shamblo006));
      chooseSingleTarget(p, op, ids.slice(0, 2), ids[1]!, [
        ids[2]!,
        ids[3]!,
        op.getCardsInZone("trash")[0]!,
      ]);
      expect(p.getHand()).toEqual([ids[1]]);
    });
  });
});
