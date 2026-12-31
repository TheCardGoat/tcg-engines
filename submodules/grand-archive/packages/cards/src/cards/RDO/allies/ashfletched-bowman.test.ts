import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import {
  answerDecision,
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { describe, it, expect } from "vitest";
import { ashfletchedBowman } from "./ashfletched-bowman.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers vUq1XBaQtU-a1 */
describe("Ashfletched Bowman Ranged", () => {
  proveRangedAlly({ card: ashfletchedBowman, power: 1, ranged: 3, classBonus: false });
});

/** @covers vUq1XBaQtU-a2 */
for (const matching of [true, false])
  for (const count of [0, 1, 2, 3])
    for (const distant of [false, true])
      it(`adds Ranged 3 per chosen Fire card for one turn, class=${matching}, count=${count}, distant=${distant}`, () => {
        const distance = entryConditionResponse("distant-bowman", {
          kind: "set-object-state",
          subject: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "controller",
              filter: { kind: "type", oneOf: ["ALLY"] },
            },
          },
          state: "distant",
          value: true,
        });
        const { game, p, q, object } = cardScenario(ashfletchedBowman, {
          matching,
          life: 40,
          zones: {
            hand: [distance, fireball],
            field: [ashfletchedBowman],
            graveyard: [...copies(4, fireball), giantTortoise],
            "main-deck": copies(5),
          },
          opponent: { graveyard: [fireball], "main-deck": copies(5) },
        });
        const bow = p.card(ashfletchedBowman),
          foe = q.zone("field")[0]!,
          fire = p.cards(fireball, { zone: "graveyard" });
        const instances = () =>
          grandArchiveObjectActiveKeywords(game.program, game.state, object(bow)).flatMap((k) =>
            k.name === "ranged" ? [k.value] : [],
          );
        advanceToMain(game, q.id);
        expect(instances()).toEqual([3]);
        expect(p.zone("banishment")).toHaveLength(0);
        advanceToPhase(game, p.id, "recollection");
        passEffectsStack(game);
        if (matching) {
          const choose = (refs: typeof fire) =>
            answerDecision(
              game,
              "resolve-effect-choice",
              refs.map((c) => c.objectId),
            );
          for (const bad of [
            fire,
            [fire[0]!, fire[0]!],
            [q.card(fireball)],
            [p.card(giantTortoise)],
            [p.card(fireball, { zone: "hand" })],
          ])
            expect(() => choose(bad)).toThrow();
          choose(fire.slice(0, count));
        }
        advanceToMain(game, p.id);
        const granted = matching ? count : 0;
        expect(p.zone("banishment")).toHaveLength(granted);
        expect(instances()).toEqual(Array(1 + granted).fill(3));
        if (distant) {
          p.activate(distance);
          passEffectsStack(game);
        }
        p.declareAttack(bow, foe);
        game.resolveCombatWithoutRetaliation();
        expect(object(foe).damage).toBe(1 + (distant ? 3 * (granted + 1) : 0));
        advanceToMain(game, q.id);
        expect(instances()).toEqual([3]);
      });
