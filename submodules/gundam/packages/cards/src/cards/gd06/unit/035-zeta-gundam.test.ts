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
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06ZetaGundam035 } from "./035-zeta-gundam.ts";

/** @behavioral-proof complete */
describe("Zeta Gundam (GD06-035)", () => {
  describePlayLimits(gd06ZetaGundam035, 5, 4);
  describe("【Once per Turn】During your turn, when this Unit destroys an enemy Unit with battle damage, choose 1 enemy Unit with 3 or less AP. Deal 2 damage to it.", () => {
    function board({ ap = 1, hp = 4 } = {}) {
      const reset = createMockCommand({
        level: 0,
        cost: 0,
        effects: [
          {
            type: "command",
            activation: { timing: ["main"] },
            directives: [
              {
                action: {
                  action: "setActive",
                  target: { owner: "friendly", cardType: "unit", count: 1, state: "rested" },
                },
              },
            ],
            sourceText: "【Main】Choose 1 rested friendly Unit. Set it as active.",
          },
        ],
      });
      const target = () => ({ card: createMockUnit({ ap, hp }), exhausted: true });
      const game = GundamTestEngine.create(
        {
          play: [gd06ZetaGundam035, createMockUnit({ ap: 5 })],
          hand: [reset],
          resourceArea: activeResources(1),
        },
        {
          play: [
            target(),
            target(),
            createMockUnit({ ap: 3, hp: 7 }),
            createMockUnit({ ap: 4, hp: 7 }),
          ],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getCardsInZone("battleArea"),
        targets = op.getCardsInZone("battleArea");
      return { game, p, op, ids, targets, reset };
    }
    it("Q508 triggers in mutual destruction and deals 2 only to an enemy of AP three or less", () => {
      const { game, p, op, ids, targets } = board({ ap: 4 });
      resolveUnitBattle(game, PLAYER_ONE, ids[0]!, targets[0]!);
      expect(p.getCardZone(gd06ZetaGundam035)).toBe(`trash:${PLAYER_ONE}`);
      expect(op.getCardZone(targets[0]!)).toBe(`trash:${PLAYER_TWO}`);
      chooseSingleTarget(p, op, [targets[2]!], targets[2]!, [targets[3]!, ids[1]!]);
      expect(op.getDamage(targets[2]!)).toBe(2);
    });
    it("triggers only once even if this Unit attacks and destroys again", () => {
      const { game, p, op, ids, targets, reset } = board();
      resolveUnitBattle(game, PLAYER_ONE, ids[0]!, targets[0]!);
      chooseSingleTarget(p, op, targets.slice(1, 3), targets[2]!);
      expectSuccess(p.playCommand(reset, { targets: [ids[0]!] }));
      resolveUnitBattle(game, PLAYER_ONE, ids[0]!, targets[1]!);
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expect(op.getDamage(targets[2]!)).toBe(2);
    });
    it.each([true, false])(
      "requires this Unit to destroy its enemy (another attacker=%s)",
      (other) => {
        const { game, p, ids, targets } = board({ hp: 5 });
        resolveUnitBattle(game, PLAYER_ONE, ids[other ? 1 : 0]!, targets[0]!);
        expect(p.getBoardView().pendingChoice).toBeFalsy();
      },
    );
  });
});
