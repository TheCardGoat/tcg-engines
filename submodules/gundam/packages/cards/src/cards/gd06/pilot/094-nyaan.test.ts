import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06Nyaan094 } from "./094-nyaan.ts";

/** @behavioral-proof complete */
describe("Nyaan (GD06-094)", () => {
  describePlayLimits(gd06Nyaan094, 4, 1);
  describePilotBurst(gd06Nyaan094);
  describe("【When Paired】Choose 1 friendly Unit. It gains the following effect during this turn:", () => {
    describe("■When this Unit deals battle damage to an enemy Unit that is Lv.4 or lower, destroy that enemy Unit.", () => {
      function pair({ ap = 1, level = 4, hp = 5, chosen = true } = {}) {
        const host = createMockUnit({ ap: 0, hp: 6, level: 5 });
        const ally = createMockUnit({ ap, hp: 6 });
        const enemy = createMockUnit({
          level,
          hp,
          ap: 1,
          effects: [
            {
              type: "triggered",
              activation: { timing: ["destroyed"] },
              directives: [{ action: { action: "draw", count: 1 } }],
              sourceText: "【Destroyed】Draw 1.",
            },
          ],
        });
        const game = GundamTestEngine.create(
          {
            hand: [gd06Nyaan094],
            play: [host, ally],
            resourceArea: activeResources(4),
            deck: 4,
          },
          { play: [{ card: enemy, exhausted: true }], shieldArea: [createMockUnit()], deck: 4 },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = p.getCardsInZone("battleArea"),
          foe = op.getCardsInZone("battleArea")[0]!;
        expectSuccess(p.assignPilot(gd06Nyaan094, host));
        chooseSingleTarget(p, op, ids, ids[chosen ? 1 : 0]!, [foe]);
        expect(p.getCardsInZone("battleArea")).toEqual(expect.arrayContaining(ids));
        return { game, p, op, id: ids[1]!, foe };
      }
      it.each([
        { ap: 1, level: 4, dies: true },
        { ap: 0, level: 4, dies: false },
        { ap: 1, level: 5, dies: false },
        { ap: 1, level: 4, chosen: false, dies: false },
        { ap: 1, level: 4, hp: 1, dies: true },
      ])(
        "Q535 requires positive battle damage by the chosen Unit to Lv.4 or below, activating Destroyed only once (%o)",
        (inputs) => {
          const { game, p, op, id, foe } = pair(inputs);
          resolveUnitBattle(game, PLAYER_ONE, id, foe);
          expect(p.getDamage(id)).toBe(1);
          expect(op.getCardZone(foe)).toBe(
            inputs.dies ? `trash:${PLAYER_TWO}` : `battleArea:${PLAYER_TWO}`,
          );
          expect(op.getHand()).toHaveLength(inputs.dies ? 1 : 0);
        },
      );
      it("expires before the opponent can take counter damage", () => {
        const { game, op, id, foe } = pair();
        restUnitsByAttackingDirectly(game, PLAYER_ONE, [id]);
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        resolveUnitBattle(game, PLAYER_TWO, foe, id);
        expect(op.getCardZone(foe)).toBe(`battleArea:${PLAYER_TWO}`);
        expect(op.getDamage(foe)).toBe(1);
      });
    });
  });
});
