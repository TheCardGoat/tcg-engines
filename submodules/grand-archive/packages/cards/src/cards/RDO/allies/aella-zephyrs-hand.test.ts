import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { aellaZephyrsHand } from "./aella-zephyrs-hand.ts";
import { spiritOfWind } from "../../DOA/champions/spirit-of-wind.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";

// Focused first-activation regression; this is not complete coverage of both abilities.
it("Aella's first activation is free, but the same source pays three on a later turn", () => {
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion: spiritOfWind,
      zones: {
        field: [aellaZephyrsHand],
        hand: Array.from({ length: 3 }, () => woodlandSquirrels),
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    },
    playerTwo: {
      champion: spiritOfWind,
      zones: {
        field: [giantTortoise],
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    },
  });
  const p = game.player("player-one");
  const target = game.player("player-two").card(giantTortoise);
  const source = p.card(aellaZephyrsHand);
  const initialIncarnation = game.state.objects[source.objectId]!.incarnation;
  const command = {
    move: "activate-ability" as const,
    sourceId: source.objectId,
    abilityId: "G8pN8Hackq-a2",
    targets: { "target-1": [target.objectId] },
  };
  p.execute(command);
  expect(p.zone("memory")).toHaveLength(0);
  passEffectsStack(game);
  expect(game.state.objects[target.objectId]!.zone).toBe("banishment");
  advanceToMain(game, p.id, game.state.turn.number);
  expect(game.state.objects[target.objectId]!.zone).toBe("field");
  expect(game.state.objects[source.objectId]!.incarnation).toBe(initialIncarnation);
  const before = game.state;
  expect(p.tryExecute(command).ok).toBe(false);
  expect(game.state).toBe(before);
  p.execute({
    ...command,
    reservePayment: p
      .zone("hand")
      .slice(0, 3)
      .map((card) => ({ kind: "card", cardId: card.objectId })),
  });
  expect(p.zone("memory")).toHaveLength(3);
  passEffectsStack(game);
  expect(game.state.objects[target.objectId]!.zone).toBe("banishment");
});

import { describe } from "vitest";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { jewelOfEnlightenment } from "../../DOA/items/jewel-of-enlightenment.ts";
import { fabledEmeraldFatestone } from "../../HVN/items/fabled-emerald-fatestone.ts";
import { scatteringGusts } from "../../DOA/actions/scattering-gusts.ts";

function restoreAella(game: GrandArchiveTestEngine) {
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
}

/** @covers G8pN8Hackq-a2 */
describe("Aella — spell suppression and per-incarnation discount", () => {
  for (const actor of ["p1", "p2"])
    for (const targetCard of [woodlandSquirrels, jewelOfEnlightenment, trainingSword])
      for (const own of [false, true])
        for (const duringEnd of [false, true])
          it(`${actor}: ${targetCard.slug}, own=${own}, end=${duringEnd}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const zones = {
              field: [
                woodlandSquirrels,
                jewelOfEnlightenment,
                trainingSword,
                giantTortoise,
                fabledEmeraldFatestone,
              ],
              "main-deck": Array.from({ length: 12 }, () => woodlandSquirrels),
            };
            let game = GrandArchiveTestEngine.startFixture({
              playerOne: {
                id: actor,
                champion: spiritOfWind,
                zones: {
                  ...zones,
                  field: [...zones.field, aellaZephyrsHand],
                  hand: Array.from({ length: 6 }, () => woodlandSquirrels),
                  graveyard: [giantTortoise],
                },
              },
              playerTwo: { id: other, champion: spiritOfWind, zones },
            });
            const source = game.player(actor).card(aellaZephyrsHand).objectId;
            const owner = own ? actor : other;
            const target = game.player(owner).card(targetCard, { zone: "field" }).objectId;
            const second = game.player(owner).card(giantTortoise, { zone: "field" }).objectId;
            if (duringEnd) {
              for (let step = 0; game.state.turn.phase !== "end" && step < 32; step++) {
                const wait = game.waitState();
                if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
                game.player(wait.playerId).pass();
              }
              expect(game.state.turn.phase).toBe("end");
            }
            const activate = (ids: (typeof target)[], cost = 0) =>
              game.player(actor).activateAbility(aellaZephyrsHand, "G8pN8Hackq-a2", {
                targets: { "target-1": ids },
                reservePayment: game
                  .player(actor)
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .slice(0, cost)
                  .map((ref) => ({ kind: "card", cardId: ref.objectId })),
              });
            const before = game.state;
            for (const invalid of [
              [],
              [target, target],
              [source],
              [game.player(actor).card(spiritOfWind).objectId],
              [game.player(actor).card(giantTortoise, { zone: "graveyard" }).objectId],
              [game.player(actor).card(fabledEmeraldFatestone).objectId],
              [game.player(other).card(fabledEmeraldFatestone).objectId],
            ]) {
              expect(() => activate(invalid)).toThrow();
              expect(game.state).toEqual(before);
            }
            activate([target]);
            expect(game.player(actor).zone("memory")).toHaveLength(0);
            expect(game.state.objects[target]!.zone).toBe("field");
            game = restoreAella(game);
            passEffectsStack(game);
            expect(game.state.objects[target]!.zone).toBe("banishment");
            const beforeSecond = game.state;
            for (const cost of [0, 2]) {
              expect(() => activate([second], cost)).toThrow();
              expect(game.state).toEqual(beforeSecond);
            }
            activate([second], 3);
            expect(game.player(actor).zone("memory")).toHaveLength(3);
            game = restoreAella(game);
            passEffectsStack(game);
            expect(game.state.objects[second]!.zone).toBe("banishment");
            expect(game.state.objects[source]!.zone).toBe("field");
            expect(game.state.objects[source]!.states.has("rested")).toBe(false);
            if (duringEnd) {
              advanceToMain(game, other, -1, true);
              expect(game.state.objects[target]!.zone).toBe("banishment");
              expect(game.state.objects[second]!.zone).toBe("banishment");
            }
            advanceToMain(game, actor, game.state.turn.number, true);
            for (const id of [target, second])
              expect(game.state.objects[id]).toMatchObject({ zone: "field", controllerId: owner });
            const afterReturn = game.state;
            expect(() => activate([target])).toThrow();
            expect(game.state).toEqual(afterReturn);
            activate([target], 3);
            passEffectsStack(game);
            expect(game.state.objects[target]!.zone).toBe("banishment");
          });

  for (const actor of ["p1", "p2"])
    it(`${actor}: suppressing and returning Aella resets the first-use discount`, () => {
      const other = actor === "p1" ? "p2" : "p1";
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          id: actor,
          champion: spiritOfWind,
          zones: {
            field: [aellaZephyrsHand],
            hand: [scatteringGusts, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
            "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
          },
        },
        playerTwo: {
          id: other,
          champion: spiritOfWind,
          zones: {
            field: [giantTortoise],
            "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
          },
        },
      });
      const source = game.player(actor).card(aellaZephyrsHand).objectId;
      const target = game.player(other).card(giantTortoise).objectId;
      const incarnation = game.state.objects[source]!.incarnation;
      game
        .player(actor)
        .activateAbility(aellaZephyrsHand, "G8pN8Hackq-a2", { targets: { "target-1": [target] } });
      passEffectsStack(game);
      game.player(actor).activate(scatteringGusts, {
        targets: { "target-allies": [source] },
        reservePayment: game
          .player(actor)
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((ref) => ({ kind: "card", cardId: ref.objectId })),
      });
      passEffectsStack(game);
      expect(game.state.objects[source]!.zone).toBe("banishment");
      game = restoreAella(game);
      advanceToMain(game, actor, game.state.turn.number, true);
      expect(game.state.objects[source]!.incarnation).toBeGreaterThan(incarnation);
      const memory = game.player(actor).zone("memory");
      game
        .player(actor)
        .activateAbility(aellaZephyrsHand, "G8pN8Hackq-a2", { targets: { "target-1": [target] } });
      expect(game.player(actor).zone("memory")).toEqual(memory);
      passEffectsStack(game);
      expect(game.state.objects[target]!.zone).toBe("banishment");
    });
});
