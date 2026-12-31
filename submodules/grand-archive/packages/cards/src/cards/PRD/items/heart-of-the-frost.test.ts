import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { heartOfTheFrost } from "./heart-of-the-frost.ts";
import { spellDamageTarget } from "../../../testing/activated-spell-fixtures.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

const restAll = entryConditionResponse("frost-rest-allies", {
  kind: "rest",
  subject: {
    kind: "each",
    collection: { zones: ["field"], filter: { kind: "type", oneOf: ["ALLY"] } },
  },
});
const wakeAll = entryConditionResponse("frost-wake-allies", {
  kind: "wake",
  subject: {
    kind: "each",
    collection: { zones: ["field"], filter: { kind: "type", oneOf: ["ALLY"] } },
  },
});

/** @covers 7NlaXYtNM6-a2 */
describe("Heart of the Frost — resolve against the current rested state", () => {
  for (const actor of ["p1", "p2"])
    for (const own of [false, true])
      for (const initialRested of [false, true])
        for (const finalRested of [false, true])
          for (const shrouded of [false, true])
            it(`${actor}: own=${own}, rested ${initialRested}->${finalRested}, Spellshroud=${shrouded}`, () => {
              const other = actor === "p1" ? "p2" : "p1";
              const ally = spellDamageTarget(shrouded);
              const champion = enableAllTestElements(
                createClassBonusTestChampion(heartOfTheFrost, false, "activation-discount"),
              );
              let game = GrandArchiveTestEngine.startFixture({
                phase: "materialize",
                playerOne: {
                  id: actor,
                  champion,
                  zones: {
                    "material-deck": [heartOfTheFrost],
                    field: [ally],
                    hand: [restAll, restAll, wakeAll],
                    "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
                  },
                },
                playerTwo: {
                  id: other,
                  champion,
                  zones: {
                    field: [ally],
                    "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
                  },
                },
              });
              const source = game.player(actor).card(heartOfTheFrost);
              const target = game.player(own ? actor : other).card(ally).objectId;
              const activate = (targets = [target]) =>
                game
                  .player(actor)
                  .activateAbility(source, "7NlaXYtNM6-a2", { targets: { "target-1": targets } });
              game.player(actor).materialize(source);
              passEffectsStack(game);
              advanceToMain(game, actor);
              expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
              const hindered = game.state;
              expect(() => activate()).toThrow();
              expect(game.state).toEqual(hindered);
              advanceToMain(game, actor, game.state.turn.number);
              expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
              if (initialRested) {
                game
                  .player(actor)
                  .activate(game.player(actor).cards(restAll, { zone: "hand" })[0]!);
                passEffectsStack(game);
              }
              expect(game.state.objects[target]!.states.has("rested")).toBe(initialRested);
              const before = game.state;
              if (shrouded) {
                expect(() => activate()).toThrow();
                expect(game.state).toEqual(before);
                return;
              }
              for (const targets of [
                [],
                [target, target],
                [source.objectId],
                [game.player(other).card(champion).objectId],
              ]) {
                expect(() => activate(targets)).toThrow();
                expect(game.state).toEqual(before);
              }
              activate();
              expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
              expect(game.markedDamage(target)).toBe(0);
              expect(game.state.objects[target]!.states.has("rested")).toBe(initialRested);
              if (initialRested !== finalRested) {
                const response = finalRested ? restAll : wakeAll;
                game
                  .player(actor)
                  .activate(game.player(actor).cards(response, { zone: "hand" })[0]!);
                for (
                  let step = 0;
                  step < 8 && game.state.objects[target]!.states.has("rested") !== finalRested;
                  step++
                ) {
                  const wait = game.waitState();
                  if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
                  game.player(wait.playerId).pass();
                }
                expect(game.state.objects[target]!.states.has("rested")).toBe(finalRested);
                expect(game.markedDamage(target)).toBe(0);
                expect(game.state.stack).toHaveLength(1);
              }
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                ),
              );
              passEffectsStack(game);
              expect(game.markedDamage(target)).toBe(finalRested ? 2 : 0);
              expect(game.state.objects[target]!.states.has("rested")).toBe(true);
              expect(game.markedDamage(game.player(own ? other : actor).card(ally).objectId)).toBe(
                0,
              );
              const spent = game.state;
              expect(() => activate()).toThrow();
              expect(game.state).toEqual(spent);
            });
});
