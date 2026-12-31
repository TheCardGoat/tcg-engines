import { expect, it } from "vitest";
import {
  currentsCardFixture,
  currentsPayment,
  chooseCurrents,
} from "../../../testing/currents-card-fixture.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { rootsOfTomorrow } from "../actions/roots-of-tomorrow.ts";
import { xukongShiftedFates } from "./xukong-shifted-fates.ts";

/** @covers Epmh7VncaR-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const direction of ["east", "south"] as const)
      for (const prior of [false, true])
        it(`${actor}: bonus=${bonus}, direction=${direction}, already preserved=${prior}`, () => {
          const change = entryConditionResponse("xukong-change-direction", {
            kind: "choose-direction",
            player: "controller",
            state: "shifting-currents",
            directions: ["north", "east", "south", "west"],
            differentFromCurrent: true,
          });
          const { game, p, q, champion } = currentsCardFixture(
            actor,
            { field: [xukongShiftedFates], hand: [rootsOfTomorrow, change] },
            bonus,
          );
          if (prior) {
            p.activate(rootsOfTomorrow, { reservePayment: currentsPayment(game, actor, 1) });
            passEffectsStack(game);
          }
          const target = q.card(champion),
            top = p.zone("main-deck").slice(0, 3);
          const material = p.zone("material-deck"),
            otherMaterial = q.zone("material-deck");
          if (bonus) chooseCurrents(game, actor, direction);
          else {
            p.activate(change);
            passEffectsStack(game);
            answerDecision(game, "resolve-direction-choice", direction);
          }
          passEffectsStack(game);
          if (!bonus || direction !== "south") {
            expect(game.state.decision).toBeNull();
            expect(p.zone("material-deck")).toEqual(material);
            expect(game.markedDamage(target.objectId)).toBe(0);
            return;
          }
          expect(game.state.decision?.kind).toBe("announce-triggered-ability");
          const before = structuredClone(game.state);
          expect(() =>
            answerDecision(game, "announce-triggered-ability", {
              targets: { "target-1": [p.card(champion).objectId] },
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          answerDecision(game, "announce-triggered-ability", {
            targets: { "target-1": [target.objectId] },
          });
          passEffectsStack(game);
          for (const card of top) {
            expect(game.state.objects[card.objectId]!.zone).toBe("material-deck");
            expect(game.state.objects[card.objectId]!.states.has("preserved")).toBe(true);
          }
          expect(p.zone("material-deck")).toHaveLength(material.length + 3);
          expect(q.zone("material-deck")).toEqual(otherMaterial);
          expect(game.markedDamage(target.objectId)).toBe(9 + (prior ? 1 : 0));
        });
