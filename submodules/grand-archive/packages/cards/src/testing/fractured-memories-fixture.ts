import { expect } from "vitest";
import { cardScenario, copies } from "./card-scenario.ts";
import { rainwovenCrysalis } from "../cards/PTM/actions/rainwoven-crysalis.ts";
import { moltenEcho } from "../cards/PTM/actions/molten-echo.ts";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { fracturedMemories } from "../cards/P25/masteries/fractured-memories.ts";
import { merlinMemoriteVassal } from "../cards/PTM/champions/merlin-memorite-vassal.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../cards/DOA/allies/giant-tortoise.ts";
import { enableAllTestElements } from "./class-bonus-test-champion.ts";
import { lineageTestChampion } from "./champion-lineage.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "./decisions.ts";
/** Gain mastery through Merlin's materialization and entry effect before the test action. */
export function fracturedMemoriesFixture(
  hand: readonly GrandArchiveAnyCard<GrandArchiveAbilityDefinition>[],
  definitions: readonly GrandArchiveAnyCard<GrandArchiveAbilityDefinition>[] = [],
  materialDeck: readonly GrandArchiveAnyCard<GrandArchiveAbilityDefinition>[] = [],
) {
  const starter = lineageTestChampion("Merlin", 0),
    merlin = enableAllTestElements(merlinMemoriteVassal),
    opponent = lineageTestChampion("Opponent", 0);
  const game = GrandArchiveTestEngine.startFixture({
    definitions: [fracturedMemories, ...definitions],
    phase: "materialize",
    playerOne: {
      champion: starter,
      zones: {
        "material-deck": [merlin, ...materialDeck],
        field: [giantTortoise],
        memory: [woodlandSquirrels],
        hand: [...hand, ...Array.from({ length: 20 }, () => woodlandSquirrels)],
        "main-deck": Array.from({ length: 4 }, () => woodlandSquirrels),
      },
    },
    playerTwo: {
      champion: opponent,
      zones: {
        field: [giantTortoise],
        "main-deck": Array.from({ length: 4 }, () => woodlandSquirrels),
      },
    },
  });
  const p = game.player("player-one"),
    q = game.player("player-two");
  p.materialize(merlin);
  passEffectsStack(game);
  answerDecision(game, "resolve-optional-effect", false);
  passEffectsStack(game);
  advanceToMain(game, p.id);
  return {
    game,
    p,
    q,
    hero: p.card(starter),
    foe: q.card(opponent),
    pay: (n: number) =>
      p
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, n)
        .map((ref) => ({ kind: "card" as const, cardId: ref.objectId })),
  };
}

/** Use a real level-up and printed effects to earn a specific mastery threshold. */
export function sheenScenario(sheen: number, options: Parameters<typeof cardScenario>[1] = {}) {
  const merlin = enableAllTestElements(merlinMemoriteVassal);
  const { zones = {}, opponent = {}, definitions = [], reserve = 5 } = options;
  const setup = cardScenario(merlin, {
    ...options,
    phase: "materialize",
    champion: enableAllTestElements(lineageTestChampion("Merlin", 0)),
    opponentChampion: enableAllTestElements(lineageTestChampion("Other", 0)),
    definitions: [fracturedMemories, ...definitions],
    reserve: reserve + 2 * Math.ceil(sheen / 2),
    zones: {
      "main-deck": copies(6),
      ...zones,
      hand: [
        ...copies(Math.floor(sheen / 2), rainwovenCrysalis),
        ...(sheen % 2 ? [moltenEcho] : []),
        ...(zones.hand ?? []),
      ],
      "material-deck": [merlin, ...(zones["material-deck"] ?? [])],
      memory: copies(1),
    },
    opponent: { "main-deck": copies(6), ...opponent },
  });
  const { game, p, q, pay } = setup;
  const hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!;
  const count = () => game.state.players[p.id]!.mastery?.counters["named:sheen"] ?? 0;
  p.materialize(merlin);
  passEffectsStack(game);
  answerDecision(game, "resolve-optional-effect", false);
  passEffectsStack(game);
  advanceToMain(game, p.id);
  for (const rain of p.cards(rainwovenCrysalis, { zone: "hand" }).slice(0, Math.floor(sheen / 2))) {
    p.activate(rain, { reservePayment: pay(2) });
    passEffectsStack(game);
  }
  if (sheen % 2) {
    p.activate(p.cards(moltenEcho, { zone: "hand" })[0]!, {
      reservePayment: pay(2),
      targets: { "target-1": [foe.objectId] },
    });
    passEffectsStack(game);
  }
  expect(count()).toBe(sheen);
  return { ...setup, hero, foe, count };
}
