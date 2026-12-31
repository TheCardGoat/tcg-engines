import { describe } from "vitest";

import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { scepterOfFascination } from "./scepter-of-fascination.ts";

/** @covers 4864k12no2-a1 */
describe("Scepter of Fascination — entry draw", () => {
  proveOnEnterDraw({
    card: scepterOfFascination,
    abilityId: "4864k12no2-a1",
    cost: { kind: "memory", amount: 1 },
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers 4864k12no2-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const rested of [false, true])
      for (const glimmer of [0, 3])
        for (const sourceRested of [false, true])
          it(`${actor}: Diao Chan=${bonus}, champion rested=${rested}, glimmer=${glimmer}, item rested=${sourceRested}`, () => {
            const champion = lineageTestChampion(bonus ? "Diao Chan" : "Other", 0);
            const foeChampion = lineageTestChampion("Opponent", 0);
            const setup = entryConditionResponse(`scepter-${rested}-${glimmer}-${sourceRested}`, {
              kind: "sequence",
              effects: [
                { kind: "rest", subject: { kind: "champion", player: "opponent" } },
                {
                  kind: rested ? "rest" : "wake",
                  subject: { kind: "champion", player: "controller" },
                },
                {
                  kind: "add-counter",
                  subject: { kind: "champion", player: "controller" },
                  counter: { named: "glimmer" },
                  amount: glimmer,
                },
                {
                  kind: sourceRested ? "rest" : "wake",
                  subject: {
                    kind: "each",
                    collection: {
                      zones: ["field"],
                      player: "controller",
                      filter: { kind: "type", oneOf: ["ITEM"] },
                    },
                  },
                },
              ],
            });
            const owner = { champion, zones: { field: [scepterOfFascination], hand: [setup] } };
            const foe = { champion: foeChampion };
            let game = GrandArchiveTestEngine.startFixture({
              firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
              playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
              playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
            });
            const p = game.player(actor),
              q = game.player(actor === "p1" ? "p2" : "p1");
            const source = p.card(scepterOfFascination).objectId,
              hero = p.card(champion).objectId,
              opponent = q.card(foeChampion).objectId;
            p.activate(setup);
            passEffectsStack(game);
            const before = structuredClone(game.state);
            if (!bonus) {
              expect(() => p.activateAbility(scepterOfFascination, "4864k12no2-a2")).toThrow();
              expect(game.state).toEqual(before);
              return;
            }
            p.activateAbility(scepterOfFascination, "4864k12no2-a2");
            expect(game.state.objects[source]?.zone).toBe("banishment");
            expect(game.state.objects[hero]?.states.has("rested")).toBe(rested);
            expect(game.state.objects[hero]?.counters["named:glimmer"] ?? 0).toBe(glimmer);
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                serializeGrandArchiveMatchSnapshot(game.state),
              ),
            );
            passEffectsStack(game);
            expect(game.state.objects[hero]?.states.has("rested")).toBe(false);
            expect(game.state.objects[hero]?.counters["named:glimmer"]).toBe(glimmer + 2);
            expect(game.state.objects[opponent]?.states.has("rested")).toBe(true);
            expect(game.state.objects[opponent]?.counters["named:glimmer"] ?? 0).toBe(0);
            const resolved = structuredClone(game.state);
            expect(() =>
              game.player(actor).activateAbility(scepterOfFascination, "4864k12no2-a2"),
            ).toThrow();
            expect(game.state).toEqual(resolved);
            expect(game.state.objects[source]?.zone).toBe("banishment");
            expect(game.state.stack).toHaveLength(0);
            expect(game.state.decision).toBeNull();
          });
