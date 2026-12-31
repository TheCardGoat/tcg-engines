import { describe } from "vitest";
import { solarProvidence } from "./solar-providence.ts";
import { proveDrawThenDiscard } from "../../../testing/draw-then-discard.ts";

/** @covers gnj9hi5ult-a1 */
describe("solar-providence — draw then discard", () => {
  proveDrawThenDiscard(solarProvidence, 1, 1);
});

import { expect, it } from "vitest";
import {
  currentsCardFixture,
  currentsPayment,
  chooseCurrents,
  currentsNegateTrigger,
} from "../../../testing/currents-card-fixture.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers gnj9hi5ult-a2 */
describe("Solar Providence — late reflexive targets", () => {
  for (const actor of ["p1", "p2"])
    for (const mode of ["nonqualifying", "damage", "negated", "declined"] as const) {
      it(`${actor}: ${mode} direction change declares damage targets only after the qualifying change`, () => {
        const from = mode === "nonqualifying" ? "north" : "south";
        const { game, p, q, champion } = currentsCardFixture(actor, {
          hand: [solarProvidence, currentsNegateTrigger],
          field: [woodlandSquirrels],
        });
        if (from === "south") chooseCurrents(game, actor, from);
        p.activate(solarProvidence, { reservePayment: currentsPayment(game, actor, 2) });
        passEffectsStack(game);
        expect(game.state.decision?.kind).toBe("resolve-effect-choice");
        answerDecision(game, "resolve-effect-choice", [
          p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId,
        ]);
        expect(game.state.decision?.kind).toBe("resolve-optional-effect");
        if (mode === "declined") {
          answerDecision(game, "resolve-optional-effect", false);
          expect(game.state.decision).toBeNull();
          expect(game.state.stack).toHaveLength(0);
          return;
        }
        answerDecision(game, "resolve-optional-effect", true);
        expect(game.state.decision?.kind).toBe("resolve-direction-choice");
        const directionState = structuredClone(game.state);
        expect(() => answerDecision(game, "resolve-direction-choice", from)).toThrow();
        expect(game.state).toEqual(directionState);
        answerDecision(game, "resolve-direction-choice", from === "south" ? "north" : "east");
        const target = q.card(champion);
        expect(game.markedDamage(target.objectId)).toBe(0);
        if (from === "south") {
          expect(game.state.decision?.kind).toBe("announce-triggered-ability");
          const before = structuredClone(game.state);
          expect(() =>
            answerDecision(game, "announce-triggered-ability", {
              targets: {
                "target-champion": [p.card(woodlandSquirrels, { zone: "field" }).objectId],
              },
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            answerDecision(current, "announce-triggered-ability", {
              targets: { "target-champion": [target.objectId] },
            });
            expect(current.markedDamage(target.objectId)).toBe(0);
            expect(current.state.stack.at(-1)?.kind).toBe("triggered-ability");
            if (mode === "negated") {
              const trigger = current.state.stack.at(-1)!;
              current.player(actor).pass();
              current
                .player(q.id)
                .activate(currentsNegateTrigger, { targets: { trigger: [trigger.id] } });
            }
            passEffectsStack(current);
            expect(current.markedDamage(target.objectId)).toBe(mode === "negated" ? 0 : 3);
          }
        } else {
          expect(game.state.decision).toBeNull();
          expect(game.state.stack).toHaveLength(0);
        }
      });
    }
});
