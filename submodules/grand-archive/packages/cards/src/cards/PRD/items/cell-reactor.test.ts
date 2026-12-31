import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { automatonDrone } from "../../ALC/tokens/automaton-drone.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { cellReactor } from "./cell-reactor.ts";

/** @covers pgmsK3mcSo-a1 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    it(`${actor}: sacrifices Powercells to add counters to ${own ? "own" : "opposing"} Automaton`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(cellReactor, false, "activation-discount"),
      );
      const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [cellReactor, automatonDrone, woodlandSquirrels, powercell, powercell],
          "main-deck": deck,
        },
      };
      const foe = { champion, zones: { field: [automatonDrone, powercell], "main-deck": deck } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(cellReactor),
        target = (own ? p : q).card(automatonDrone),
        other = (own ? q : p).card(automatonDrone),
        cells = p.cards(powercell, { zone: "field" });
      const before = structuredClone(game.state);
      for (const ids of [
        [],
        [source.objectId],
        [q.card(powercell).objectId],
        [p.card(woodlandSquirrels, { zone: "field" }).objectId],
      ]) {
        expect(() =>
          p.activateAbility(source, "pgmsK3mcSo-a1", {
            targets: { "target-1": [target.objectId] },
            costSelections: [ids],
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      for (const id of [
        p.card(champion).objectId,
        p.card(woodlandSquirrels, { zone: "field" }).objectId,
        cells[0]!.objectId,
      ]) {
        expect(() =>
          p.activateAbility(source, "pgmsK3mcSo-a1", {
            targets: { "target-1": [id] },
            costSelections: [[cells[0]!.objectId]],
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      for (let n = 1; n <= 2; n++) {
        p.activateAbility(source, "pgmsK3mcSo-a1", {
          targets: { "target-1": [target.objectId] },
          costSelections: [[cells[n - 1]!.objectId]],
        });
        expect(game.state.objects[cells[n - 1]!.objectId]?.zone).not.toBe("field");
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        expect(game.state.objects[target.objectId]!.counters.buff ?? 0).toBe(n - 1);
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        expect(game.state.objects[target.objectId]!.counters.buff).toBe(n);
        expect(game.state.objects[other.objectId]!.counters.buff ?? 0).toBe(0);
        for (const property of ["power", "life"] as const)
          expect(
            deriveGrandArchiveNumericProperty(game.state.objects[target.objectId]!, property, {
              program: game.program,
              state: game.state,
              controllerId: p.id,
              bindings: {},
            }),
          ).toBe(1 + n);
        if (n === 1) advanceToMain(game, actor, game.state.turn.number);
      }
    });
