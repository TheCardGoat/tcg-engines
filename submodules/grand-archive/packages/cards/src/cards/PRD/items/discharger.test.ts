import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { discharger } from "./discharger.ts";

// A fixed removal uses the engine's exact-count rule, including shortfalls.
// See the Discharger ruling note in the engine coverage guide.
/** @covers wAq6lxxwBA-a1 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    for (const championTarget of [false, true])
      for (const amount of [0, 1, 2, 3, 4, 5, 8])
        it(`${actor}: resolves against ${amount} static counters on ${own ? "own" : "opposing"} ${championTarget ? "champion" : "ally"}`, () => {
          const champion = enableAllTestElements(
            createClassBonusTestChampion(discharger, false, "activation-discount"),
          );
          const setup = entryConditionResponse("discharger-setup", {
            kind: "add-counter",
            subject: { kind: "each", collection: { zones: ["field"], player: "each-player" } },
            counter: "static",
            amount,
          });
          const owner = {
            champion,
            zones: {
              field: [discharger, woodlandSquirrels],
              hand: [setup],
              graveyard: [woodlandSquirrels],
            },
          };
          const foe = { champion, zones: { field: [woodlandSquirrels] } };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          let p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1"),
            selected = own ? p : q;
          const source = p.card(discharger),
            target = selected.card(championTarget ? champion : woodlandSquirrels, {
              zone: "field",
            }),
            other = (own ? q : p).card(champion);
          p.activate(setup);
          passEffectsStack(game);
          expect(game.state.objects[target.objectId]!.counters.static ?? 0).toBe(amount);
          const wait = game.waitState();
          if (wait.kind === "opportunity" && wait.playerId !== p.id)
            game.player(wait.playerId).pass();
          const before = game.state;
          for (const invalid of [
            [],
            [p.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
            [target.objectId, target.objectId],
          ]) {
            expect(() =>
              p.activateAbility(source, "wAq6lxxwBA-a1", { targets: { "target-1": invalid } }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          p.activateAbility(source, "wAq6lxxwBA-a1", {
            targets: { "target-1": [target.objectId] },
          });
          expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
          expect(game.state.objects[target.objectId]!.counters.static ?? 0).toBe(amount);
          game = restoreImbuedEntry(game);
          p = game.player(actor);
          q = game.player(q.id);
          passEffectsStack(game);
          expect(game.state.objects[target.objectId]!.counters.static ?? 0).toBe(
            amount >= 4 ? amount - 4 : amount,
          );
          expect(game.state.objects[other.objectId]!.counters.static ?? 0).toBe(amount);
        });
