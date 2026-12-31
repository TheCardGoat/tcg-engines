import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { resumeScenario } from "../../../testing/card-scenario.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { greaterBoonOfHorses } from "./greater-boon-of-horses.ts";
import { lesserBoonOfApollo } from "./lesser-boon-of-apollo.ts";
import { refurbish } from "../../DOA/actions/refurbish.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { greaterBoonOfLuxera } from "./greater-boon-of-luxera.ts";
import { it, expect } from "vitest";

/** @covers Klb4tguLek-a1 */
/** @covers Klb4tguLek-a2 */
/** @covers Klb4tguLek-a3 */
it("bestows before Spirits, keeps its name across restore, forbids generation and rewards only the next matching activation", () => {
  const setup = entryConditionResponse("luxera", {
    kind: "sequence",
    effects: [
      {
        kind: "deal-damage",
        source: { kind: "source" },
        recipient: { kind: "champion", player: "controller" },
        amount: 4,
      },
      {
        kind: "generate",
        card: "Woodland Squirrels",
        player: "controller",
        destination: { zone: "memory" },
      },
      {
        kind: "generate",
        card: "Refurbish",
        player: "controller",
        destination: { zone: "memory" },
      },
    ],
  });
  const player = (id: string) => ({
    id,
    name: id,
    startingChampionDefinitionId: spiritOfFire.canonicalId,
    materialDeck: [
      { definitionId: spiritOfFire.canonicalId, count: 1 },
      { definitionId: trainingSword.canonicalId, count: 1 },
    ],
    mainDeck: [
      { definitionId: woodlandSquirrels.canonicalId, count: 15 },
      { definitionId: setup.canonicalId, count: 15 },
    ],
    pantheon: {
      lesserBoonDefinitionId: lesserBoonOfApollo.canonicalId,
      greaterBoonDefinitionId:
        id === "player-one" ? greaterBoonOfLuxera.canonicalId : greaterBoonOfHorses.canonicalId,
      barrierDefinitionId: pantheonBarrier.canonicalId,
    },
  });
  const start = GrandArchiveTestEngine.start(
    [
      spiritOfFire,
      trainingSword,
      woodlandSquirrels,
      refurbish,
      setup,
      lesserBoonOfApollo,
      greaterBoonOfLuxera,
      greaterBoonOfHorses,
      pantheonBarrier,
    ],
    {
      mode: "pantheon",
      randomSeed: 11,
      firstPlayerId: "player-one",
      players: [player("player-one"), player("player-two"), player("player-three")],
    },
    { validateDeckConstruction: false },
  );
  const first = start.player("player-one");
  const boon = first.card(greaterBoonOfLuxera, { zone: "pantheon" });
  const before = start.state;
  expect(first.tryExecute({ move: "complete-pregame-actions" }).ok).toBe(false);
  expect(start.state).toEqual(before);
  first.execute({ move: "bestow-boon", cardId: boon.objectId });
  expect(first.cards(spiritOfFire, { zone: "field" })).toHaveLength(0);
  expect(start.state.decision?.kind).toBe("resolve-effect-choice");
  const { game, p, object } = resumeScenario(start);
  for (const name of ["Spirit of Fire", "Training Sword", "Unknown Name"]) {
    const pending = game.state;
    expect(() => answerDecision(game, "resolve-effect-choice", name)).toThrow();
    expect(game.state).toEqual(pending);
  }
  answerDecision(game, "resolve-effect-choice", "Woodland Squirrels");
  expect(object(boon).facing).toBe("face-up");
  for (const seat of game.state.turnOrder)
    game.player(seat).execute({ move: "complete-pregame-actions" });
  expect(game.state.status).toBe("playing");
  expect(p.tryExecute({ move: "bestow-boon", cardId: boon.objectId }).ok).toBe(false);
  const hero = p.card(spiritOfFire, { zone: "field" });
  for (let n = 0; n < 3; n++) {
    p.activate(p.cards(setup, { zone: "hand" })[0]!);
    passEffectsStack(game);
  }
  expect(p.cards(woodlandSquirrels, { zone: "memory" })).toHaveLength(0);
  expect(p.cards(refurbish, { zone: "memory" })).toHaveLength(3);
  expect(object(hero).damage).toBe(4);
  const deck = p.zone("main-deck");
  for (const occurrence of [1, 2]) {
    p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
    passEffectsStack(game);
    expect(p.zone("main-deck")).toEqual(deck.slice(2));
    expect(p.zone("hand")).toEqual(expect.arrayContaining(deck.slice(0, 2)));
    expect(object(hero).damage).toBe(1);
    expect(p.cards(woodlandSquirrels, { zone: "field" })).toHaveLength(occurrence);
  }
});
