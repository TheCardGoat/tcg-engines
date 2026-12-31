import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { describePilotCommand } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st12WiseLeaderSPride014 } from "./014-wise-leader-s-pride.ts";

/** @behavioral-proof complete */
describe("Wise Leader's Pride (ST12-014)", () => {
  describeCommandLimits(st12WiseLeaderSPride014, 3, 1, "action");
  describePilotCommand(st12WiseLeaderSPride014, "M'Quve", 3, 1);
  describe("【Action】Choose 1 friendly Unit. It gains the following effect during this battle：", () => {
    describe("■When this Unit destroys an enemy Unit with battle damage, choose 1 enemy Unit with 2 or less AP. Destroy it.", () => {
      function battle({ counter = false, chosen = true, lethal = true, trade = true } = {}) {
        const fighter = createMockUnit({ ap: 3, hp: trade ? 2 : 6 });
        const partner = createMockUnit({ ap: 1, hp: 4 });
        const foe = createMockUnit({ ap: 2, hp: lethal ? 3 : 4 });
        const game = GundamTestEngine.create(
          {
            hand: [st12WiseLeaderSPride014],
            resourceArea: activeResources(3),
            play: [{ card: fighter, exhausted: counter }, partner],
          },
          {
            play: [
              { card: foe, exhausted: !counter },
              ...[1, 2, 3].map((ap) => createMockUnit({ ap, hp: 4 })),
            ],
          },
          { initialActivePlayer: counter ? PLAYER_TWO : PLAYER_ONE },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = p.getCardsInZone("battleArea"),
          targets = op.getCardsInZone("battleArea");
        if (counter) {
          expectSuccess(op.enterBattle(foe, ids[0]!));
          expectSuccess(p.passBlock());
        } else {
          expectSuccess(p.enterBattle(fighter, targets[0]!));
          expectSuccess(op.passBlock());
          expectSuccess(op.passBattleAction());
        }
        expectSuccess(p.playCommand(st12WiseLeaderSPride014));
        chooseSingleTarget(p, op, ids, ids[chosen ? 0 : 1]!, [targets[0]!]);
        expect(op.getCardsInZone("battleArea")).toEqual(targets);
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
        return { p, op, ids, targets };
      }
      it.each([{ counter: false }, { counter: true }, { trade: false }])(
        "Q449 chooses another enemy of AP 2 or less on a battle kill including simultaneous destruction (%o)",
        (options) => {
          const { p, op, ids, targets } = battle(options);
          expect(op.getCardZone(targets[0]!)).toBe(`trash:${PLAYER_TWO}`);
          if (!("trade" in options)) expect(p.getCardZone(ids[0]!)).toBe(`trash:${PLAYER_ONE}`);
          chooseSingleTarget(p, op, targets.slice(1, 3), targets[2]!, [
            targets[0]!,
            targets[3]!,
            ids[1]!,
          ]);
          expect(op.getCardsInZone("battleArea")).toEqual([targets[1], targets[3]]);
        },
      );
      it.each([{ chosen: false }, { lethal: false }])(
        "needs the chosen Unit to destroy its opponent (%o)",
        (options) => {
          const { p, op, targets } = battle(options);
          expect(p.getBoardView().pendingChoice).toBeFalsy();
          expect(op.getCardsInZone("battleArea")).toEqual(
            "chosen" in options ? targets.slice(1) : targets,
          );
        },
      );
    });
  });
});
