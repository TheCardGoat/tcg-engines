import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { unbridledFlare } from "./unbridled-flare.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";

function champion(shrouded: boolean): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  const base = lineageTestChampion(shrouded ? "Shrouded" : "Plain", 0);
  const face = requireSingleFace(base);
  return {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...face,
        abilities: shrouded
          ? [
              {
                id: "flare-champion-a1",
                kind: "static",
                staticKind: "intrinsic",
                text: "Spellshroud",
                keyword: { name: "spellshroud" },
              },
            ]
          : [],
      },
    },
  };
}
const removeSource = entryConditionResponse("flare-remove-source", {
  kind: "destroy",
  subject: {
    kind: "each",
    collection: {
      zones: ["field"],
      player: "controller",
      filter: { kind: "type", oneOf: ["ITEM"] },
    },
  },
});

/** @covers hXERTZPM0w-a1 */
/** @covers hXERTZPM0w-a2 */
describe("Unbridled Flare — activated Spell damage and costs", () => {
  for (const actor of ["p1", "p2"])
    for (const damage of [1, 2] as const)
      for (const own of [false, true])
        for (const shrouded of [false, true])
          for (const removed of [false, true])
            for (const opposingTurn of [false, true])
              it(`${actor}: damage=${damage}, own=${own}, shroud=${shrouded}, remove=${removed}, opposing turn=${opposingTurn}`, () => {
                const other = actor === "p1" ? "p2" : "p1";
                const hero = champion(shrouded);
                let game = GrandArchiveTestEngine.startFixture({
                  firstPlayer: opposingTurn ? "playerTwo" : "playerOne",
                  playerOne: {
                    id: actor,
                    champion: hero,
                    zones: {
                      field: [unbridledFlare, woodlandSquirrels],
                      hand: [removeSource, fireball],
                      graveyard: [fireball, fireball, fireball, fireball, woodlandSquirrels],
                      "main-deck": [woodlandSquirrels],
                    },
                  },
                  playerTwo: {
                    id: other,
                    champion: hero,
                    zones: { graveyard: [fireball], "main-deck": [woodlandSquirrels] },
                  },
                });
                if (opposingTurn) game.player(other).pass();
                expect(game.waitState()).toMatchObject({ kind: "opportunity", playerId: actor });
                const source = game.player(actor).card(unbridledFlare).objectId;
                const target = game.player(own ? actor : other).card(hero).objectId;
                const fires = game
                  .player(actor)
                  .cards(fireball, { zone: "graveyard" })
                  .map((ref) => ref.objectId);
                const ability = damage === 1 ? "hXERTZPM0w-a1" : "hXERTZPM0w-a2";
                const activate = (cost = fires.slice(0, 2), targets = [target]) =>
                  game.player(actor).activateAbility(unbridledFlare, ability, {
                    targets: { "target-1": targets },
                    ...(damage === 2 ? { costSelections: [cost] } : {}),
                  });
                const before = game.state;
                if (shrouded) {
                  expect(() => activate()).toThrow();
                  expect(game.state).toEqual(before);
                  return;
                }
                for (const targets of [
                  [],
                  [target, target],
                  [source],
                  [game.player(actor).card(woodlandSquirrels, { zone: "field" }).objectId],
                ]) {
                  expect(() => activate(undefined, targets)).toThrow();
                  expect(game.state).toEqual(before);
                }
                if (damage === 2) {
                  for (const payment of [
                    [],
                    fires.slice(0, 1),
                    fires.slice(0, 3),
                    [fires[0]!, fires[0]!],
                    [fires[0]!, game.player(other).card(fireball).objectId],
                    [fires[0]!, game.player(actor).card(fireball, { zone: "hand" }).objectId],
                    [
                      fires[0]!,
                      game.player(actor).card(woodlandSquirrels, { zone: "graveyard" }).objectId,
                    ],
                  ]) {
                    expect(() => activate(payment)).toThrow();
                    expect(game.state).toEqual(before);
                  }
                }
                activate();
                expect(game.state.objects[source]!.states.has("rested")).toBe(true);
                for (const [index, id] of fires.entries())
                  expect(game.state.objects[id]!.zone).toBe(
                    damage === 2 && index < 2 ? "banishment" : "graveyard",
                  );
                expect(game.markedDamage(target)).toBe(0);
                if (removed) {
                  game.player(actor).activate(removeSource);
                  for (
                    let step = 0;
                    step < 8 && game.state.objects[source]!.zone === "field";
                    step++
                  ) {
                    const wait = game.waitState();
                    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
                    game.player(wait.playerId).pass();
                  }
                  expect(game.state.objects[source]!.zone).toBe("banishment");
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
                expect(game.markedDamage(target)).toBe(damage);
                expect(
                  game.markedDamage(game.player(own ? other : actor).card(hero).objectId),
                ).toBe(0);
                expect(game.state.objects[source]!.zone).toBe(removed ? "banishment" : "field");
                if (!removed) {
                  const wait = game.waitState();
                  if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
                  if (wait.playerId !== actor) game.player(wait.playerId).pass();
                  expect(game.waitState()).toMatchObject({ kind: "opportunity", playerId: actor });
                  const rested = game.state;
                  for (const next of ["hXERTZPM0w-a1", "hXERTZPM0w-a2"] as const) {
                    expect(() =>
                      game.player(actor).activateAbility(unbridledFlare, next, {
                        targets: { "target-1": [target] },
                        ...(next === "hXERTZPM0w-a2" ? { costSelections: [fires.slice(2)] } : {}),
                      }),
                    ).toThrow();
                    expect(game.state).toEqual(rested);
                  }
                }
              });
});
