import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { whirlwindReaper } from "./whirlwind-reaper.ts";
import { it, expect } from "vitest";

/** @covers x7yc0ije4d-a1 */
for (const n of [0, 1, 2])
  for (const accept of [true, false])
    it(`wakes only after paying one preparation, counters=${n}, accept=${accept}`, () => {
      const setup = entryConditionResponse("prepare", {
        kind: "add-counter",
        subject: { kind: "champion", player: "controller" },
        counter: "preparation",
        amount: n,
      });
      const { game, p, q, object } = cardScenario(whirlwindReaper, {
        zones: { field: [whirlwindReaper], hand: [setup] },
      });
      const source = p.card(whirlwindReaper),
        hero = p.zone("field")[0]!;
      p.activate(setup);
      passEffectsStack(game);
      p.declareAttack(source, q.zone("field")[0]!);
      game.resolveCombatWithoutRetaliation();
      advanceToPhase(game, p.id, "end");
      expect(object(source).states.has("rested")).toBe(true);
      passEffectsStack(game);
      if (n || game.state.decision) {
        answerDecision(game, "resolve-optional-effect", accept);
        passEffectsStack(game);
      }
      const spent = n > 0 && accept;
      expect(object(hero).counters.preparation ?? 0).toBe(n - Number(spent));
      expect(object(source).states.has("rested")).toBe(!spent);
    });
