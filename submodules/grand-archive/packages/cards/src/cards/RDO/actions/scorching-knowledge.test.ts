import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { scorchingKnowledge } from "./scorching-knowledge.ts";
import { proveEmpowerAction } from "../../../testing/empower-action.ts";

/** @covers ECx3KFWqFD-a1 */
describe("Scorching Knowledge — Empower 3", () => proveEmpowerAction(scorchingKnowledge));

/** @covers ECx3KFWqFD-a2 */
for (const rai of [true, false])
  for (const n of [0, 1, 2])
    for (const payCost of [true, false])
      it(`adds three more Empower only if Rai removes an enlighten counter, Rai=${rai}, counters=${n}, pay=${payCost}`, () => {
        const setup = entryConditionResponse("enlighten", {
          kind: "add-counter",
          subject: { kind: "champion", player: "controller" },
          counter: "enlighten",
          amount: n,
        });
        const { game, p, object, pay } = cardScenario(scorchingKnowledge, {
          reserve: 1,
          name: rai ? "Rai" : "Other",
          zones: { hand: [scorchingKnowledge, setup] },
        });
        const hero = p.zone("field")[0]!;
        p.activate(setup);
        passEffectsStack(game);
        p.activate(scorchingKnowledge, { reservePayment: pay(1) });
        passEffectsStack(game);
        expect(game.state.players[p.id]!.states.empower).toBe(3);
        if (rai && (n || game.state.decision)) {
          answerDecision(game, "resolve-optional-effect", payCost);
          passEffectsStack(game);
        }
        const paid = rai && n > 0 && payCost;
        expect(game.state.decision).toBeNull();
        expect(object(hero).counters.enlighten ?? 0).toBe(n - Number(paid));
        expect(game.state.players[p.id]!.states.empower).toBe(paid ? 6 : 3);
      });
