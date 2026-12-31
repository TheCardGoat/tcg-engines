import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveCard,
  GrandArchiveEffect,
  GrandArchiveAnyCard,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { type GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import { lineageTestChampion } from "./champion-lineage.ts";
import { requireSingleFace } from "./class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "./decisions.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { fireball } from "../cards/DOA/actions/fireball.ts";
import { protoKeyCrest } from "../cards/P25/items/proto-key-crest.ts";
import { pantheonBarrier } from "../cards/PP1/tokens/pantheon-barrier.ts";
import { lesserBoonOfFaust, greaterBoonOfFaust } from "./review-set.ts";
type Card = GrandArchiveCard<GrandArchiveAbilityDefinition>;
type Definition = GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;
export function setupPantheonBoons({
  lesser = lesserBoonOfFaust,
  greater = greaterBoonOfFaust,
  rank = 0,
  as = lesser,
  extras = [],
  randomSeed = 72,
  four = false,
  abilities = [],
}: {
  lesser?: Card;
  greater?: Card;
  rank?: number;
  as?: Card;
  extras?: Definition[];
  randomSeed?: number;
  four?: boolean;
  abilities?: GrandArchiveEffect[];
} = {}) {
  const chosen = requireSingleFace(as);
  const setupActions: GrandArchiveEffect[] = [
    {
      kind: "sequence",
      effects: [
        { kind: "draw", amount: 16, player: "controller" },
        { kind: "draw", amount: 2, player: "each-opponent" },
        { kind: "draw", amount: 2, player: "each-opponent", to: "memory" },
        {
          kind: "for-each-player",
          players: "each-player",
          bindEachAs: "who",
          effect: {
            kind: "generate",
            card: fireball.canonicalId,
            player: { binding: "who" },
            destination: { zone: "hand" },
          },
        },
      ],
    },
    ...abilities,
  ];
  const champions = Array.from({ length: rank + 1 }, (_, level): Card => {
    const base = lineageTestChampion("Boon", level),
      face = requireSingleFace(base);
    return {
      ...base,
      layout: {
        kind: "single-faced",
        face: {
          ...face,
          typeLine: {
            ...face.typeLine,
            classes: chosen.typeLine.classes,
            subtypes: chosen.typeLine.classes,
          },
          elements: [
            "FIRE",
            "WIND",
            "WATER",
            "ASTRA",
            ...chosen.elements.filter((element) => element === "EXIA" || element === "ARCANE"),
          ],
          cost: { kind: "memory", amount: 0 },
          stats: { level, life: 80, power: 1 },
          abilities: setupActions.map((effect, i) => ({
            kind: "activated",
            activation: "ability",
            id: `boon-${level}-a${i + 1}`,
            text: "Set up the Pantheon scenario.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect,
          })),
        },
      },
    };
  });
  const champion = champions[0]!;
  const setup = (id: string): GrandArchivePantheonPlayerSetup => ({
    id,
    name: id,
    startingChampionDefinitionId: champion.canonicalId,
    mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 70 }],
    materialDeck: [...champions, protoKeyCrest].map((c) => ({
      definitionId: c.canonicalId,
      count: 1,
    })),
    pantheon: {
      lesserBoonDefinitionId: lesser.canonicalId,
      greaterBoonDefinitionId: greater.canonicalId,
      barrierDefinitionId: pantheonBarrier.canonicalId,
    },
  });
  const three = [setup("p1"), setup("p2"), setup("p3")] as const;
  const game = GrandArchiveTestEngine.start(
    [
      ...champions,
      woodlandSquirrels,
      fireball,
      protoKeyCrest,
      pantheonBarrier,
      lesser,
      greater,
      ...extras,
    ],
    {
      mode: "pantheon",
      firstPlayerId: "p1",
      randomSeed,
      players: four ? [...three, setup("p4")] : three,
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  const p = game.player("p1"),
    q = game.player("p2"),
    r = game.player("p3");
  advanceToMain(game, p.id);
  for (const higher of champions.slice(1)) {
    for (let step = 0; step < 128; step++) {
      const wait = game.waitState();
      if (wait.kind === "materialization-choice") {
        if (wait.playerId === p.id) break;
        game.player(wait.playerId).execute({ move: "skip-materialization" });
      } else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
      else throw new Error(`Unexpected ${wait.kind}`);
    }
    p.materialize(higher);
    passEffectsStack(game);
    advanceToMain(game, p.id);
  }
  function prepare(i: number) {
    p.activateAbility(champion, `boon-${rank}-a${i}`);
    passEffectsStack(game);
  }
  prepare(1);
  const pay = (n: number) =>
    p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, n)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
  const bestow = (card: Card, alternative = false) => {
    const cost = requireSingleFace(card).cost;
    if (cost.kind !== "reserve" || typeof cost.amount !== "number")
      throw new Error("Non-numeric payment");
    const cardId = p.card(card).objectId;
    p.execute({
      move: "bestow-boon",
      cardId,
      ...(alternative
        ? { costOptionIndex: 1, costSelections: [[p.card(protoKeyCrest).objectId]] }
        : { reservePayment: pay(cost.amount) }),
    });
    passEffectsStack(game);
  };
  return { game, p, q, r, champion, prepare, pay, bestow };
}

export function generate(
  card: Card,
  zone: "hand" | "graveyard" | "field" | "memory" = "hand",
  amount = 1,
): GrandArchiveEffect {
  return {
    kind: "generate",
    card: card.canonicalId,
    player: "controller",
    destination: { zone },
    amount,
  };
}
