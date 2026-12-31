import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { craggyFatestone } from "./craggy-fatestone.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import type { GrandArchiveSubject } from "@tcg/grand-archive-types";

const ownItems: GrandArchiveSubject = {
  kind: "each",
  collection: { zones: ["field"], player: "controller", filter: { kind: "type", oneOf: ["ITEM"] } },
};
/** @covers h8n1520m2d-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const counters of [0, 1, 2, 3])
      for (const rested of [false, true])
        it(`${actor}: transform with bonus=${bonus}, buff=${counters}, rested=${rested}`, () => {
          const setup = entryConditionResponse(`craggy-${counters}-${rested}`, {
            kind: "sequence",
            effects: [
              { kind: "add-counter", subject: ownItems, counter: "buff", amount: counters },
              ...(rested ? [{ kind: "rest" as const, subject: ownItems }] : []),
            ],
          });
          const owner = {
            champion: lineageTestChampion(bonus ? "Guo Jia" : "Other", 0),
            zones: { field: [craggyFatestone], hand: [setup] },
          };
          const foe = { champion: lineageTestChampion("Opponent", 0) };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            source = p.card(craggyFatestone).objectId;
          p.activate(setup);
          passEffectsStack(game);
          const before = structuredClone(game.state);
          if (!bonus || counters < 2 || rested) {
            expect(() => p.activateAbility(craggyFatestone, "h8n1520m2d-a2")).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(craggyFatestone, "h8n1520m2d-a2");
          expect(game.state.objects[source]?.states.has("rested")).toBe(true);
          expect(game.state.objects[source]?.face).toBe("default");
          expect(game.state.objects[source]?.counters.buff).toBe(counters);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              serializeGrandArchiveMatchSnapshot(game.state),
            ),
          );
          passEffectsStack(game);
          expect(game.state.objects[source]?.face).toBe("transformed");
          expect(game.state.objects[source]?.states.has("rested")).toBe(true);
          expect(game.state.objects[source]?.counters.buff).toBe(counters);
          expect(game.state.objects[source]?.zone).toBe("field");
          expect(game.player(actor).card(craggyFatestone).objectId).toBe(source);
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });

for (const actor of ["p1", "p2"])
  it(`${actor}: losing buff counters in response does not undo the activation permission`, () => {
    const setup = entryConditionResponse("craggy-add", {
      kind: "add-counter",
      subject: ownItems,
      counter: "buff",
      amount: 2,
    });
    const remove = entryConditionResponse("craggy-remove", {
      kind: "remove-counter",
      subject: ownItems,
      counter: "buff",
      amount: 2,
    });
    const owner = {
      champion: lineageTestChampion("Guo Jia", 0),
      zones: { field: [craggyFatestone], hand: [setup, remove] },
    };
    const foe = { champion: lineageTestChampion("Opponent", 0) };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      source = p.card(craggyFatestone).objectId;
    p.activate(setup);
    passEffectsStack(game);
    p.activateAbility(craggyFatestone, "h8n1520m2d-a2");
    p.activate(remove);
    passEffectsStack(game);
    expect(game.state.objects[source]?.counters.buff ?? 0).toBe(0);
    expect(game.state.objects[source]?.face).toBe("transformed");
    expect(game.state.objects[source]?.states.has("rested")).toBe(true);
    expect(game.state.stack).toHaveLength(0);
  });

import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { drawnBlade } from "../../P26/weapons/drawn-blade.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers h8n1520m2d-a1 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    for (const zero of [false, true])
      it(`${actor}: buff trigger from own=${own}, zero memory cost=${zero}`, () => {
        const materializer = own ? actor : actor === "p1" ? "p2" : "p1";
        const card = zero ? trainingSword : drawnBlade;
        const game = GrandArchiveTestEngine.startFixture({
          phase: "materialize",
          firstPlayer: materializer === "p1" ? "playerOne" : "playerTwo",
          playerOne: {
            id: "p1",
            champion: lineageTestChampion("Other", 0),
            zones: {
              field: actor === "p1" ? [craggyFatestone] : [],
              "material-deck": [card],
              memory: [woodlandSquirrels],
            },
          },
          playerTwo: {
            id: "p2",
            champion: lineageTestChampion("Other", 0),
            zones: {
              field: actor === "p2" ? [craggyFatestone] : [],
              "material-deck": [card],
              memory: [woodlandSquirrels],
            },
          },
        });
        const source = game.player(actor).card(craggyFatestone).objectId;
        game.player(materializer).materialize(card);
        expect(game.state.objects[source]?.counters.buff ?? 0).toBe(0);
        passEffectsStack(game);
        expect(game.player(materializer).card(card, { zone: "field" })).toBeDefined();
        expect(game.state.objects[source]?.counters.buff ?? 0).toBe(!own && zero ? 1 : 0);
        expect(game.state.stack).toHaveLength(0);
      });

/** @covers 63zw4a01wf-a2 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    for (const zero of [false, true])
      it(`${actor}: transformed materialization restriction, own=${own}, zero=${zero}`, () => {
        const setup = entryConditionResponse("cragback-setup", {
          kind: "add-counter",
          subject: ownItems,
          counter: "buff",
          amount: 2,
        });
        const card = zero ? trainingSword : drawnBlade;
        const zones = {
          "material-deck": [card],
          memory: [woodlandSquirrels],
          "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
        };
        const owner = {
          champion: lineageTestChampion("Guo Jia", 0),
          zones: { ...zones, field: [craggyFatestone], hand: [setup] },
        };
        const foe = { champion: lineageTestChampion("Opponent", 0), zones };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor);
        p.activate(setup);
        passEffectsStack(game);
        p.activateAbility(craggyFatestone, "h8n1520m2d-a2");
        passEffectsStack(game);
        const materializer = own ? actor : actor === "p1" ? "p2" : "p1";
        for (let i = 0; i < 128; i++) {
          const wait = game.waitState();
          if (wait.kind === "materialization-choice" && wait.playerId === materializer) break;
          if (wait.kind === "materialization-choice")
            game.player(wait.playerId).execute({ move: "skip-materialization" });
          else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
          else throw new Error(`Unexpected ${wait.kind}`);
        }
        expect(game.waitState().kind).toBe("materialization-choice");
        if (!own && zero) {
          const before = structuredClone(game.state);
          expect(() => game.player(materializer).materialize(card)).toThrow();
          expect(game.state).toEqual(before);
        } else {
          game.player(materializer).materialize(card);
          passEffectsStack(game);
          expect(game.player(materializer).card(card, { zone: "field" })).toBeDefined();
        }
      });
