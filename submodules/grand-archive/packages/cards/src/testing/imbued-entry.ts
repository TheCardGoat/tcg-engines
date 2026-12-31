import { cardScenario, copies } from "./card-scenario.ts";
import { passEffectsStack } from "./decisions.ts";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/testing";
import { expect } from "vitest";
import type { GrandArchiveObjectId } from "@tcg/grand-archive-engine/runtime";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { fireball } from "../cards/DOA/actions/fireball.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "./class-bonus-test-champion.ts";

export type ImbueEntryPayment = "matching" | "below-threshold" | "unrevealed";

/** Ordinary public activation, with independent expected printed cost/threshold supplied by the test. */
export function imbuedEntryFixture(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  cost: number,
  payment: ImbueEntryPayment = "matching",
  deckSize = 3,
) {
  const champion = enableAllTestElements(
    grantTestChampionLevel(createClassBonusTestChampion(card, false, "activation-discount"), 2),
  );
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion,
      zones: {
        hand: [...Array.from({ length: cost + 1 }, () => card), woodlandSquirrels],
        "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
      },
    },
    playerTwo: {
      champion,
      zones: {
        hand: [fireball, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
        "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
      },
    },
  });
  const p = game.player("player-one");
  const copies = p.cards(card, { zone: "hand" });
  const source = copies.at(-1)!;
  const donors = copies.slice(0, payment === "below-threshold" ? cost - 1 : cost);
  if (payment === "below-threshold") donors.push(p.card(woodlandSquirrels, { zone: "hand" }));
  p.activate(source, {
    reservePayment: donors.map((ref) => ({ kind: "card", cardId: ref.objectId })),
    revealForImbue: payment !== "unrevealed",
  });
  expect(game.state.stack.at(-1)?.activationStates.includes("imbued")).toBe(payment === "matching");
  return { game, source, donors };
}

export function restoreImbuedEntry(game: GrandArchiveTestEngine) {
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
}

/** Resolve exactly the top stack item, preserving the pending entry trigger below it. */
export function resolveEntryTop(game: GrandArchiveTestEngine) {
  for (let pass = 0; pass < 2; pass++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
    game.player(wait.playerId).pass();
  }
}

export function destroyEntrySource(
  game: GrandArchiveTestEngine,
  sourceId: GrandArchiveObjectId,
  removal = fireball,
) {
  const p = game.player("player-one"),
    q = game.player("player-two");
  p.pass();
  q.activate(removal, {
    reservePayment: q
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((ref) => ({ kind: "card", cardId: ref.objectId })),
    targets: { "target-1": [sourceId] },
  });
  resolveEntryTop(game);
  expect(game.state.objects[sourceId]?.zone).toBe("graveyard");
}

/** Pay with the specified element donors and ordinary filler. Stop at any entry choice. */
export function playImbueEntry(
  card: Parameters<typeof cardScenario>[0],
  donor: Parameters<typeof cardScenario>[0],
  cost: number,
  count: number,
  reveal: boolean,
  options: NonNullable<Parameters<typeof cardScenario>[1]> = {},
  x?: number,
) {
  const fixture = cardScenario(card, {
    ...options,
    zones: {
      ...options.zones,
      hand: [
        card,
        ...copies(count, donor),
        ...copies(cost - count),
        ...(options.zones?.hand ?? []),
      ],
    },
  });
  const { p, game } = fixture;
  const source = p.card(card, { zone: "hand" });
  const payments = [
    ...p
      .cards(donor, { zone: "hand" })
      .filter((ref) => ref.objectId !== source.objectId)
      .slice(0, count),
    ...p.cards(woodlandSquirrels, { zone: "hand" }).slice(0, cost - count),
  ];
  p.activate(source, {
    revealForImbue: reveal,
    reservePayment: payments.map(({ objectId }) => ({ kind: "card" as const, cardId: objectId })),
    ...(x === undefined ? {} : { variables: { X: x } }),
  });
  const imbued = game.state.stack.at(-1)?.activationStates.includes("imbued");
  passEffectsStack(game);
  return { ...fixture, source, imbued };
}
