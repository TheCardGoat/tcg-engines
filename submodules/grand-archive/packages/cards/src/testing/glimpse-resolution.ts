import { expect } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { createClassBonusTestChampion } from "./class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";

export function glimpseDeck(size = 7) {
  return Array.from({ length: size }, () => woodlandSquirrels);
}

/** Check the exact objects and chooser, then reverse the looked-at cards and split them. */
export function arrangeGlimpse(
  game: GrandArchiveTestEngine,
  actor: string,
  count: number,
  topCount = 1,
) {
  const p = game.player(actor);
  const deck = p.zone("main-deck");
  const seen = deck.slice(0, count);
  if (!seen.length) {
    expect(game.state.decision).toBeFalsy();
    return deck;
  }
  const ids = seen.map((ref) => ref.objectId);
  expect(game.state.decision).toMatchObject({
    kind: "resolve-glimpse",
    playerId: p.id,
    cardIds: ids,
  });
  for (const illegal of [
    ids.slice(1),
    [...ids, ids[0]],
    ...(deck[count] ? [[deck[count]!.objectId, ...ids.slice(1)]] : []),
  ]) {
    const pending = game.state;
    expect(() =>
      answerDecision(game, "resolve-glimpse", { kind: "reorder", top: illegal, bottom: [] }),
    ).toThrow();
    expect(game.state).toEqual(pending);
  }
  const reversed = seen.reverse();
  const top = reversed.slice(0, topCount),
    bottom = reversed.slice(topCount);
  answerDecision(game, "resolve-glimpse", {
    kind: "reorder",
    top: top.map((r) => r.objectId),
    bottom: bottom.map((r) => r.objectId),
  });
  return [...top, ...deck.slice(count), ...bottom];
}

type Card = GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;

/** Activate a card in main with a known deck and pay exactly the specified reserve. */
export function activateBeforeGlimpse(
  card: Card,
  cost: number,
  options: {
    actor?: "player-one" | "player-two";
    field?: Card[];
    opposingField?: Card[];
    deck?: Card[];
    definitions?: Card[];
    seed?: number;
  } = {},
) {
  const champion = createClassBonusTestChampion(card, false, "activation-discount");
  const owner = {
    champion,
    preserveMainDeckOrder: true,
    zones: {
      field: options.field ?? [],
      hand: [card, ...glimpseDeck(cost)],
      "main-deck": options.deck ?? glimpseDeck(),
    },
  };
  const other = {
    champion,
    zones: { field: options.opposingField ?? [], "main-deck": glimpseDeck() },
  };
  const second = options.actor === "player-two";
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: second ? "playerTwo" : "playerOne",
    randomSeed: options.seed ?? 1,
    playerOne: second ? other : owner,
    playerTwo: second ? owner : other,
    definitions: options.definitions ?? [],
  });
  const player = game.player(second ? "player-two" : "player-one");
  const deck = player.zone("main-deck"),
    source = player.card(card, { zone: "hand" });
  const payment = player.cards(woodlandSquirrels, { zone: "hand" });
  player.activate(source, {
    reservePayment: payment.map((ref) => ({ kind: "card", cardId: ref.objectId })),
  });
  expect(player.zone("memory")).toHaveLength(cost);
  expect(player.zone("main-deck")).toEqual(deck);
  passEffectsStack(game);
  return { game, player, deck, source, payment, hero: player.card(champion) };
}
