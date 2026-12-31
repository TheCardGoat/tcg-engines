import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { fractalOfSparks } from "./fractal-of-sparks.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers 5pw07bh5wf-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const ownTarget of [false, true])
      for (const route of ["normal", "rested", "departed"] as const)
        it(`${actor}: class=${bonus}, own target=${ownTarget}, ${route}`, () => {
          const champion = enableAllTestElements(
            createClassBonusTestChampion(fractalOfSparks, bonus, "activation-discount"),
          );
          const rest = entryConditionResponse("sparks-rest", {
            kind: "rest",
            subject: {
              kind: "each",
              collection: {
                zones: ["field"],
                player: "controller",
                filter: { kind: "type", oneOf: ["PHANTASIA"] },
              },
            },
          });
          const remove = entryConditionResponse("sparks-remove", {
            kind: "banish-object",
            subject: {
              kind: "each",
              collection: {
                zones: ["field"],
                player: "controller",
                filter: { kind: "type", oneOf: ["PHANTASIA"] },
              },
            },
          });
          const owner = {
            champion,
            zones: {
              field: [fractalOfSparks, woodlandSquirrels],
              hand: [rest, remove, woodlandSquirrels, woodlandSquirrels],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: {
              field: [fractalOfSparks, woodlandSquirrels],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(fractalOfSparks),
            target = (ownTarget ? p : q).card(champion),
            other = (ownTarget ? q : p).card(champion);
          const args = { targets: { "target-1": [target.objectId] } };
          if (route === "rested") {
            p.activate(rest);
            passEffectsStack(game);
          }
          if (!bonus || route === "rested") {
            const before = structuredClone(game.state);
            expect(() => p.activateAbility(source, "5pw07bh5wf-a2", args)).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          for (const ids of [
            [],
            [source.objectId],
            [p.card(woodlandSquirrels, { zone: "field" }).objectId],
            [q.card(woodlandSquirrels).objectId],
            [target.objectId, other.objectId],
            [target.objectId, target.objectId],
          ]) {
            const before = structuredClone(game.state);
            expect(() =>
              p.activateAbility(source, "5pw07bh5wf-a2", { targets: { "target-1": ids } }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          p.activateAbility(source, "5pw07bh5wf-a2", args);
          expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
          expect(game.markedDamage(target.objectId)).toBe(0);
          const paid = structuredClone(game.state);
          expect(() => p.activateAbility(source, "5pw07bh5wf-a2", args)).toThrow();
          expect(game.state).toEqual(paid);
          if (route === "departed") p.activate(remove);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          expect(game.markedDamage(target.objectId)).toBe(1);
          expect(game.markedDamage(other.objectId)).toBe(0);
          expect(game.state.objects[source.objectId]!.zone).toBe(
            route === "departed" ? "banishment" : "field",
          );
          expect(game.state.objects[q.card(fractalOfSparks).objectId]!.states.has("rested")).toBe(
            false,
          );
          game = restoreImbuedEntry(game);
          expect(game.markedDamage(target.objectId)).toBe(1);
          if (route === "normal") {
            advanceToMain(game, p.id, game.state.turn.number);
            expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
            game.player(actor).activateAbility(source, "5pw07bh5wf-a2", args);
            passEffectsStack(game);
            expect(game.markedDamage(target.objectId)).toBe(2);
            expect(game.markedDamage(other.objectId)).toBe(0);
          }
        });
