import { answerDecision, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { wavekeepersBond } from "./wavekeepers-bond.ts";
import { proveLevelUpRecovery } from "../../../testing/level-up-recovery.ts";

/** @covers WWlknyTxGA-a1 */
describe("Wavekeeper's Bond — level-up recovery", () =>
  proveLevelUpRecovery(wavekeepersBond, 2, "WWlknyTxGA-a1"));

/** @covers WWlknyTxGA-a2 */
for (const level of [2, 3, 4])
  for (const sacrifice of [true, false])
    it(`requires level three and the optional sacrifice before drawing, level=${level}, sacrifice=${sacrifice}`, () => {
      const { game, p, object } = cardScenario(wavekeepersBond, {
        level,
        zones: { field: [wavekeepersBond], "main-deck": copies(3) },
      });
      const source = p.card(wavekeepersBond),
        top = p.zone("main-deck")[0]!;
      advanceToPhase(game, p.id, "end");
      passEffectsStack(game);
      if (level >= 3) {
        answerDecision(game, "resolve-optional-effect", sacrifice);
        passEffectsStack(game);
      }
      const spent = level >= 3 && sacrifice;
      expect(game.state.decision).toBeNull();
      expect(object(source).zone).toBe(spent ? "graveyard" : "field");
      expect(object(top).zone).toBe(spent ? "memory" : "main-deck");
    });
