import { describe } from "vitest";

import { proveStartingChampionDraw } from "../../../testing/starting-champion-draw.ts";
import { spiritOfPurity } from "./spirit-of-purity.ts";

/** @covers FUCJA8IAMi-a1 */
describe("Spirit of Purity — starting champion entry draw", () => {
  proveStartingChampionDraw({ card: spiritOfPurity });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers FUCJA8IAMi-a2 */
for (const actor of ["p1", "p2"])
  for (const [ownCount, otherCount] of [
    [0, 0],
    [1, 3],
    [2, 2],
    [3, 1],
    [3, 3],
  ])
    it(`${actor}: each player banishes up to two available cards from graveyards ${ownCount}/${otherCount}`, () => {
      const successor = lineageTestChampion("Purity Test", 1),
        opponent = lineageTestChampion("Opponent", 0);
      const owner = {
        champion: spiritOfPurity,
        lineage: [successor],
        zones: { graveyard: Array.from({ length: ownCount! }, () => woodlandSquirrels) },
      };
      const foe = {
        champion: opponent,
        zones: { graveyard: Array.from({ length: otherCount! }, () => woodlandSquirrels) },
      };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        hero = p.card(spiritOfPurity, { zone: "field" });
      const ownGrave = p.zone("graveyard"),
        otherGrave = q.zone("graveyard"),
        before = structuredClone(game.state);
      expect(() => q.activateAbility(hero, "FUCJA8IAMi-a2")).toThrow();
      expect(game.state).toEqual(before);
      p.activateAbility(hero, "FUCJA8IAMi-a2");
      expect(p.cards(spiritOfPurity, { zone: "banishment" })).toHaveLength(1);
      expect(p.zone("graveyard")).toEqual(ownGrave);
      expect(q.zone("graveyard")).toEqual(otherGrave);
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      for (let step = 0; step < 4 && game.state.decision; step++) {
        const decision = game.state.decision;
        if (decision.kind !== "resolve-effect-choice")
          throw new Error(`Unexpected ${decision.kind}`);
        const choosing = game.player(decision.playerId),
          cards = choosing.zone("graveyard");
        const invalid = structuredClone(game.state);
        if (cards.length > 2) {
          expect(() =>
            answerDecision(game, "resolve-effect-choice", [cards[0]!.objectId]),
          ).toThrow();
          expect(game.state).toEqual(invalid);
        }
        answerDecision(
          game,
          "resolve-effect-choice",
          cards.slice(0, 2).map((c) => c.objectId),
        );
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(p.zone("graveyard")).toHaveLength(Math.max(0, ownCount! - 2));
      expect(q.zone("graveyard")).toHaveLength(Math.max(0, otherCount! - 2));
      expect(
        ownGrave.filter((c) => game.state.objects[c.objectId]!.zone === "banishment"),
      ).toHaveLength(Math.min(2, ownCount!));
      expect(
        otherGrave.filter((c) => game.state.objects[c.objectId]!.zone === "banishment"),
      ).toHaveLength(Math.min(2, otherCount!));
    });

import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain } from "../../../testing/decisions.ts";
import { lesserBoonOfApollo } from "../../PP1/boons/lesser-boon-of-apollo.ts";
import { greaterBoonOfHorses } from "../../PP1/boons/greater-boon-of-horses.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";

it("each of three players chooses their own graveyard cards", () => {
  const base = lineageTestChampion("Purity Multiplayer", 1),
    successor = {
      ...base,
      layout: {
        kind: "single-faced" as const,
        face: { ...requireSingleFace(base), cost: { kind: "memory" as const, amount: 0 } },
      },
    };
  const filler = entryConditionResponse("purity-grave-setup", {
    kind: "recover",
    player: "controller",
    amount: 0,
  });
  const setup = (id: string): GrandArchivePantheonPlayerSetup => ({
    id,
    name: id,
    startingChampionDefinitionId: spiritOfPurity.canonicalId,
    mainDeck: [
      { definitionId: filler.canonicalId, count: 30 },
      { definitionId: woodlandSquirrels.canonicalId, count: 10 },
    ],
    materialDeck: [
      { definitionId: spiritOfPurity.canonicalId, count: 1 },
      { definitionId: successor.canonicalId, count: 1 },
    ],
    pantheon: {
      lesserBoonDefinitionId: lesserBoonOfApollo.canonicalId,
      greaterBoonDefinitionId: greaterBoonOfHorses.canonicalId,
      barrierDefinitionId: pantheonBarrier.canonicalId,
    },
  });
  let game = GrandArchiveTestEngine.start(
    [
      spiritOfPurity,
      successor,
      filler,
      woodlandSquirrels,
      lesserBoonOfApollo,
      greaterBoonOfHorses,
      pantheonBarrier,
    ],
    {
      mode: "pantheon",
      firstPlayerId: "p1",
      randomSeed: 43,
      players: [setup("p1"), setup("p2"), setup("p3")],
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  for (const id of ["p1", "p2", "p3"]) {
    if (game.state.turn.playerId !== id || game.state.turn.phase !== "main")
      advanceToMain(game, id, game.state.turn.number);
    const player = game.player(id);
    for (let turn = 0; turn < 12 && player.cards(filler, { zone: "hand" }).length < 3; turn++)
      advanceToMain(game, id, game.state.turn.number);
    expect(player.cards(filler, { zone: "hand" }).length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < 3; i++) {
      player.activate(player.cards(filler, { zone: "hand" })[0]!);
      passEffectsStack(game);
    }
    expect(player.zone("graveyard")).toHaveLength(3);
  }
  for (let step = 0; step < 128; step++) {
    const wait = game.waitState();
    if (wait.kind === "materialization-choice" && wait.playerId === game.player("p1").id) break;
    if (wait.kind === "materialization-choice")
      game.player(wait.playerId).execute({ move: "skip-materialization" });
    else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
    else throw new Error(`Unexpected ${wait.kind}`);
  }
  game.player("p1").materialize(successor);
  passEffectsStack(game);
  advanceToMain(game, "p1");
  const hero = game.player("p1").card(spiritOfPurity, { zone: "field" });
  game.player("p1").activateAbility(hero, "FUCJA8IAMi-a2");
  game = restoreImbuedEntry(game);
  passEffectsStack(game);
  const choosers: string[] = [];
  for (let step = 0; step < 6 && game.state.decision; step++) {
    const decision = game.state.decision;
    if (decision.kind !== "resolve-effect-choice") throw new Error(`Unexpected ${decision.kind}`);
    const player = game.player(decision.playerId);
    choosers.push(player.id);
    answerDecision(
      game,
      "resolve-effect-choice",
      player
        .zone("graveyard")
        .slice(0, 2)
        .map((c) => c.objectId),
    );
    passEffectsStack(game);
  }
  expect(new Set(choosers)).toEqual(new Set(["p1", "p2", "p3"]));
  for (const id of ["p1", "p2", "p3"]) expect(game.player(id).zone("graveyard")).toHaveLength(1);
});
