import { describe } from "vitest";
import { shizunOfTheAsh } from "./shizun-of-the-ash.ts";
import { proveOptionalLoot } from "../../../testing/optional-loot.ts";
/** @covers pnDUy9jUbo-a1 */
describe("shizunOfTheAsh optional entry discard", () =>
  proveOptionalLoot({
    card: shizunOfTheAsh,
    abilityId: "pnDUy9jUbo-a1",
    onAttack: false,
    cost: 2,
    buff: false,
  }));

import { expect, it } from "vitest";
import {
  spellDamageTarget,
  spellDirectionControl,
} from "../../../testing/activated-spell-fixtures.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";

import { currentsCardFixture } from "../../../testing/currents-card-fixture.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers pnDUy9jUbo-a2 */
describe("Shizun of the Ash — directional Spell ability", () => {
  for (const actor of ["p1", "p2"])
    for (const bonus of [false, true])
      for (const direction of ["north", "east", "south", "west"] as const)
        for (const own of [false, true])
          for (const shrouded of [false, true])
            it(`${actor}: Kongming=${bonus}, ${direction}, own=${own}, Spellshroud=${shrouded}`, () => {
              const recipient = spellDamageTarget(shrouded);
              const setup = currentsCardFixture(
                actor,
                {
                  field: [shizunOfTheAsh, recipient, spellDirectionControl],
                  hand: [fireball],
                  graveyard: [fireball, fireball, woodlandSquirrels],
                },
                bonus,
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
              const source = game.player(actor).card(shizunOfTheAsh).objectId;
              const target = game.player(own ? actor : other).card(recipient).objectId;
              const fire = game
                .player(actor)
                .cards(fireball, { zone: "graveyard" })
                .map((ref) => ref.objectId);
              const activate = (cost = [fire[0]!], targets = [target]) =>
                game.player(actor).activateAbility(shizunOfTheAsh, "pnDUy9jUbo-a2", {
                  targets: { "target-1": targets },
                  costSelections: [cost],
                });
              expect(game.state.objects[source]!.states.has("rested")).toBe(false);
              const before = game.state;
              const enabled =
                bonus && (direction === "north" || direction === "south") && !shrouded;
              if (!enabled) {
                expect(() => activate()).toThrow();
                expect(game.state).toEqual(before);
                return;
              }
              for (const cost of [
                [],
                fire,
                [fire[0]!, fire[0]!],
                [game.player(actor).card(woodlandSquirrels, { zone: "graveyard" }).objectId],
                [game.player(other).cards(fireball, { zone: "graveyard" })[0]!.objectId],
                [game.player(actor).card(fireball, { zone: "hand" }).objectId],
              ]) {
                expect(() => activate(cost)).toThrow();
                expect(game.state).toEqual(before);
              }
              for (const targets of [
                [],
                [target, target],
                [game.player(other).card(setup.champion, { zone: "field" }).objectId],
              ]) {
                expect(() => activate([fire[0]!], targets)).toThrow();
                expect(game.state).toEqual(before);
              }
              activate();
              expect(game.state.objects[source]!.states.has("rested")).toBe(true);
              expect(game.state.objects[fire[0]!]!.zone).toBe("banishment");
              expect(game.state.objects[fire[1]!]!.zone).toBe("graveyard");
              expect(game.markedDamage(target)).toBe(0);
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                ),
              );
              passEffectsStack(game);
              expect(game.markedDamage(target)).toBe(4);
              expect(
                game.markedDamage(game.player(own ? other : actor).card(recipient).objectId),
              ).toBe(0);
              const rested = game.state;
              expect(() => activate([fire[1]!])).toThrow();
              expect(game.state).toEqual(rested);
            });
});
