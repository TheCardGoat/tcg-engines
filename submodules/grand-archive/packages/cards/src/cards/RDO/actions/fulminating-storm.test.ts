import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { fulminatingStorm } from "./fulminating-storm.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack, answerDecision } from "../../../testing/decisions.ts";

/** @covers cECG4Wrl9M-a1 @covers cECG4Wrl9M-a2 */
describe("Fulminating Storm — chosen counters, damage and class draw", () => {
  for (const actor of ["p1", "p2"])
    for (const matching of [false, true])
      for (const [available, chosen] of [
        [0, 0],
        [2, 1],
        [3, 3],
        [5, 2],
        [6, 6],
        [9, 8],
        [12, 9],
        [12, 0],
      ])
        it(`${actor}: class=${matching}, ${chosen} of ${available} counters`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = createClassBonusTestChampion(
            fulminatingStorm,
            matching,
            "activation-discount",
          );
          // Synthetic setup action supplies counters through the public effect pipeline.
          const prepare = entryConditionResponse(`storm-${available}`, {
            kind: "add-counter",
            subject: {
              kind: "each",
              collection: { zones: ["field"], filter: { kind: "type", oneOf: ["CHAMPION"] } },
            },
            counter: "enlighten",
            amount: available!,
          });
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: {
              id: actor,
              champion,
              zones: {
                hand: [
                  prepare,
                  fulminatingStorm,
                  woodlandSquirrels,
                  woodlandSquirrels,
                  woodlandSquirrels,
                ],
                "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
              },
            },
            playerTwo: { id: other, champion, zones: { "main-deck": [woodlandSquirrels] } },
          });
          const hero = game.player(actor).card(champion).objectId;
          const foe = game.player(other).card(champion).objectId;
          game.player(actor).activate(prepare);
          passEffectsStack(game);
          game.player(actor).activate(fulminatingStorm, {
            reservePayment: game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .map((ref) => ({ kind: "card", cardId: ref.objectId })),
          });
          passEffectsStack(game);
          if (available! > 0) {
            expect(game.state.decision).toMatchObject({
              kind: "resolve-counter-allocation",
              minimum: 0,
              maximum: Math.min(9, available!),
              candidates: [{ objectId: hero, available }],
            });
            expect(game.markedDamage(foe)).toBe(0);
            const before = game.state;
            for (const allocations of [
              [{ objectId: hero, amount: 10 }],
              [{ objectId: foe, amount: 1 }],
              [
                { objectId: hero, amount: 1 },
                { objectId: hero, amount: 1 },
              ],
            ]) {
              expect(() =>
                answerDecision(game, "resolve-counter-allocation", { allocations }),
              ).toThrow();
              expect(game.state).toEqual(before);
            }
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            answerDecision(game, "resolve-counter-allocation", {
              allocations: chosen === 0 ? [] : [{ objectId: hero, amount: chosen! }],
            });
            passEffectsStack(game);
          }
          expect(game.state.objects[hero]!.counters.enlighten ?? 0).toBe(available! - chosen!);
          expect(game.state.objects[foe]!.counters.enlighten ?? 0).toBe(available);
          expect(game.markedDamage(foe)).toBe(chosen);
          expect(game.markedDamage(hero)).toBe(0);
          const draw = matching ? Math.floor(chosen! / 3) : 0;
          expect(game.player(actor).zone("hand")).toHaveLength(draw);
          expect(game.player(actor).zone("main-deck")).toHaveLength(5 - draw);
          expect(game.player(other).zone("hand")).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });
});
