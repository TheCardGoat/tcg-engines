import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { ministerOfCeremony } from "./minister-of-ceremony.ts";
import { currentsCardFixture } from "../../../testing/currents-card-fixture.ts";
import {
  spellDamageTarget,
  spellDirectionControl,
} from "../../../testing/activated-spell-fixtures.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { advanceToMain, advanceToRecollection } from "../../../testing/shifting-currents.ts";

/** @covers 7gz0j8p4sx-a1 */
describe("Minister of Ceremony — East-facing Spell damage", () => {
  for (const actor of ["p1", "p2"])
    for (const kongming of [false, true])
      for (const direction of ["north", "east", "south", "west"] as const)
        for (const own of [false, true])
          for (const kind of ["ally", "champion", "spellshroud"] as const)
            it(`${actor}: Kongming=${kongming}, ${direction}, own=${own}, ${kind}`, () => {
              const ally = spellDamageTarget(kind === "spellshroud");
              const setup = currentsCardFixture(
                actor,
                { field: [ministerOfCeremony, ally, spellDirectionControl] },
                kongming,
              );
              let game = setup.game;
              const other = actor === "p1" ? "p2" : "p1";
              if (direction !== "north") {
                game.player(actor).activateAbility(spellDirectionControl, "spell-direction-a1");
                passEffectsStack(game);
                answerDecision(game, "resolve-direction-choice", direction);
                passEffectsStack(game);
              }
              expect(game.state.players[game.player(actor).id]!.states["shifting-currents"]).toBe(
                direction,
              );
              const source = game.player(actor).card(ministerOfCeremony).objectId;
              const recipient = kind === "champion" ? setup.champion : ally;
              const target = game
                .player(own ? actor : other)
                .card(recipient, { zone: "field" }).objectId;
              const activate = (targets = [target]) =>
                game.player(actor).activateAbility(ministerOfCeremony, "7gz0j8p4sx-a1", {
                  targets: { "target-1": targets },
                });
              const before = game.state;
              if (direction !== "east" || kind === "spellshroud") {
                expect(() => activate()).toThrow();
                expect(game.state).toEqual(before);
                return;
              }
              for (const targets of [
                [],
                [target, target],
                [game.player(actor).card(spellDirectionControl).objectId],
              ]) {
                expect(() => activate(targets)).toThrow();
                expect(game.state).toEqual(before);
              }
              activate();
              expect(game.state.objects[source]!.states.has("rested")).toBe(true);
              expect(game.markedDamage(target)).toBe(0);
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                ),
              );
              passEffectsStack(game);
              expect(game.markedDamage(target)).toBe(3);
              expect(
                game.markedDamage(
                  game.player(own ? other : actor).card(recipient, { zone: "field" }).objectId,
                ),
              ).toBe(0);
              const rested = game.state;
              expect(() => activate()).toThrow();
              expect(game.state).toEqual(rested);
            });
});

describe("Minister of Ceremony — slow-speed admission", () => {
  for (const actor of ["p1", "p2"])
    for (const kongming of [false, true])
      for (const window of [
        "own-main",
        "own-response",
        "opponent-main",
        "own-recollection",
      ] as const)
        it(`${actor}: Kongming=${kongming}, window=${window}`, () => {
          const ally = spellDamageTarget(false);
          const { game } = currentsCardFixture(
            actor,
            { field: [ministerOfCeremony, ally, spellDirectionControl] },
            kongming,
          );
          const other = actor === "p1" ? "p2" : "p1";
          game.player(actor).activateAbility(spellDirectionControl, "spell-direction-a1");
          passEffectsStack(game);
          answerDecision(game, "resolve-direction-choice", "east");
          passEffectsStack(game);
          if (window === "opponent-main") advanceToMain(game, other);
          else if (window === "own-recollection") advanceToRecollection(game, actor);
          else if (window === "own-response")
            game.player(actor).activateAbility(spellDirectionControl, "spell-direction-a1");
          for (let step = 0; step < 2; step++) {
            const wait = game.waitState();
            if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
            if (wait.playerId === actor) break;
            game.player(wait.playerId).pass();
          }
          expect(game.waitState()).toMatchObject({ kind: "opportunity", playerId: actor });
          expect(game.state.players[game.player(actor).id]!.states["shifting-currents"]).toBe(
            "east",
          );
          const source = game.player(actor).card(ministerOfCeremony).objectId;
          expect(game.state.objects[source]!.states.has("rested")).toBe(false);
          const target = game.player(other).card(ally).objectId;
          const before = game.state;
          const activate = () =>
            game.player(actor).activateAbility(ministerOfCeremony, "7gz0j8p4sx-a1", {
              targets: { "target-1": [target] },
            });
          if (window !== "own-main") {
            expect(() => activate()).toThrow();
            expect(game.state).toEqual(before);
          } else {
            activate();
            passEffectsStack(game);
            expect(game.markedDamage(target)).toBe(3);
          }
        });
});
