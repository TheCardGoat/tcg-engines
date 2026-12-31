import {
  getGameplayCard,
  limitedBlankBattlefieldId,
  previewCardsById,
} from "@tcg/riftbound-cards/gameplay";
import { domains, hasAnyCardKind, hasCardKind } from "@tcg/riftbound-types";
import type { Domain } from "@tcg/riftbound-types";
import { random } from "./random.ts";

/** A null battlefield represents a textless blank. Main excludes the separately listed champion. */
export interface LimitedDeck {
  domains: readonly Domain[];
  legend?: string;
  champion?: string;
  main: readonly string[];
  runes: readonly string[];
  battlefields: readonly (string | null)[];
}

interface LimitedPool {
  format: "sealed" | "draft";
  bestOf: 1 | 3;
  /** Physical printings admitted to the pool by the judge, excluding giveaways. */
  cards: readonly string[];
  bannedNames?: readonly string[];
}

const basicRunes = new Set([
  "Body Rune",
  "Calm Rune",
  "Chaos Rune",
  "Fury Rune",
  "Mind Rune",
  "Order Rune",
]);

/** Tournament 602.1 and 602.3–4. Every unused pool copy becomes part of the sideboard. */
export function registerLimitedDeck(pool: LimitedPool, deck: LimitedDeck) {
  const minimum = pool.format === "sealed" ? 25 : 20;
  if (deck.main.length + Number(deck.champion !== undefined) < minimum)
    throw new Error(`Main Deck including Chosen Champion requires at least ${minimum} cards`);
  if (deck.runes.length !== 12) throw new Error("Rune Deck requires exactly 12 runes");
  if (pool.bestOf === 1 && deck.battlefields.length !== 3)
    throw new Error("Choose three battlefields for best of one");

  const identity = new Set(deck.domains);
  const legend = deck.legend === undefined ? undefined : getGameplayCard(deck.legend);
  if (legend && (!hasCardKind(legend, "legend") || legend.token))
    throw new Error("Invalid Champion Legend");
  if (
    !identity.size ||
    identity.size !== deck.domains.length ||
    deck.domains.some((d) => !domains.includes(d))
  )
    throw new Error("Choose distinct legal domains");
  if (
    identity.size > 3 &&
    (!legend || deck.domains.filter((d) => !legend.domains.includes(d)).length > 1)
  )
    throw new Error("Choose up to three domains or the Legend's domains plus one");
  const remaining = [...pool.cards];
  for (const id of remaining) {
    if (previewCardsById.has(id)) throw new Error("Preview card in Limited pool: " + id);
    if (id === limitedBlankBattlefieldId)
      throw new Error("Blank battlefields are not physical pool cards");
    getGameplayCard(id);
  }
  function use(id: string, group: "main" | "champion" | "legend" | "rune" | "battlefield") {
    if (previewCardsById.has(id)) throw new Error("Preview card in Limited deck: " + id);
    const card = getGameplayCard(id);
    if (card.token || !card.behavior) throw new Error(`Unsupported deck card: ${id}`);
    if (pool.bannedNames?.includes(card.name))
      throw new Error(`Banned in this Limited format: ${card.name}`);
    if (group === "main" && !hasAnyCardKind(card, ["unit", "spell", "gear"]))
      throw new Error(`Invalid Main Deck card: ${id}`);
    if (group === "champion" && (!hasCardKind(card, "unit") || !card.champion))
      throw new Error("Chosen Champion must be a Champion Unit");
    if ((group === "rune" || group === "battlefield") && !hasCardKind(card, group))
      throw new Error(`Expected ${group}: ${id}`);
    if (card.domains.some((d) => !identity.has(d)))
      throw new Error(`Outside Limited domain identity: ${id}`);
    const slot = remaining.indexOf(id);
    if (slot >= 0) remaining.splice(slot, 1);
    else if (group !== "rune" || !basicRunes.has(card.name))
      throw new Error(`No remaining pool copy: ${id}`);
  }
  if (deck.legend !== undefined) use(deck.legend, "legend");
  if (deck.champion !== undefined) use(deck.champion, "champion");
  for (const id of deck.main) use(id, "main");
  for (const id of deck.runes) use(id, "rune");
  for (const id of deck.battlefields) if (id !== null) use(id, "battlefield");
  return { pool: structuredClone(pool), deck: structuredClone(deck), sideboard: remaining };
}

export type LimitedRegistration = ReturnType<typeof registerLimitedDeck>;

/** 602.3.e.3/g. No pre-game exchange in best of one. */
export function prepareLimitedBestOfOne(registration: LimitedRegistration, seed: number) {
  if (registration.pool.bestOf !== 1) throw new Error("Expected best-of-one registration");
  const rng = { rng: seed >>> 0 || 0x9e3779b9 };
  const index = Math.floor(random(rng) * registration.deck.battlefields.length);
  return {
    deck: structuredClone(registration.deck),
    battlefield: registration.deck.battlefields[index],
    rng: rng.rng,
  };
}

/** 403.4 and 602.4. Rebuild from the original pool between games of a series. */
export function sideboardLimitedDeck(registration: LimitedRegistration, next: LimitedDeck) {
  if (registration.pool.bestOf !== 3)
    throw new Error("Best-of-one preparation has no sideboarding step");
  return registerLimitedDeck(registration.pool, next);
}
