/**
 * Alpha Clash card catalog assembly.
 *
 * `src/cards/**` holds the hand-authored executable specifications (one
 * module per card); `src/generated/**` holds the printed records and the
 * generated registry that joins them. This module is the only import
 * surface: `getCard`/`hasCard`/`allCards` for lookup, `officialCatalog` for
 * the authored official set, and the preview fixtures and helpers.
 */

import { indexCatalog } from "./printing-index.ts";
import type { AcCardDefinition } from "@tcg/alpha-clash-types";
import { officialCardData } from "./generated/card-registry.generated.ts";
import { officialSourceMeta } from "./generated/printed-source-meta.generated.ts";
import { previewSet } from "./cards/preview-set.ts";

export { officialSourceMeta };
export { officialCardData, officialCardData as officialCatalog };
export {
  printedCatalog,
  printedSets,
  getPrintedCardRecord,
  hasPrintedCardRecord,
} from "./printed-database.ts";
export type { PrintedAlphaClashCardRecord, PrintedAlphaClashPrinting } from "./printed-database.ts";
export { officialCardImageUrl, officialProductImageUrl, hasMissingArtwork } from "./artwork.ts";
export {
  alphaClashPrintingEffectiveRarityCode,
  defaultAlphaClashPrintingId,
  getAlphaClashCanonicalForCardId,
  getAlphaClashCardDisplay,
  getAlphaClashPrintingInfo,
  getAlphaClashPrintingInfosForCanonical,
  isAlphaClashAlternateArtPrinting,
  isAlphaClashPrintingOfCanonical,
  listAlphaClashCanonicalIds,
  type AlphaClashPrintingInfo,
  type AltArtRarityCode,
} from "./atelier.ts";

export {
  previewDeck,
  previewDeckIds,
  previewSet,
  titan,
  warden,
  skirmisher,
  vanguard,
  hawk,
  juggernaut,
  phantom,
  reaper,
  breaker,
  colossus,
  bombardier,
  tormentor,
  ambusher,
  hotspur,
  lifegiver,
  herald,
  bloodsportsChampion,
  spellSentinel,
  prismGuard,
  solarFlare,
  rally,
  insight,
  smite,
  interrupt,
  powerUp,
  fortify,
  totalNegation,
  hydraStrike,
  prismCannon,
  counterstrikeTrap,
  insightTrap,
  powerGauntlet,
  atomicLance,
  frontline,
  warzone,
} from "./cards/preview-set.ts";
export * from "./named.ts";
export { accessory, action, clashCard, clashground, contender } from "./helpers/index.ts";
export type {
  AcAccessoryInput,
  AcActionInput,
  AcClashgroundInput,
  AcClashInput,
  AcContenderInput,
} from "./helpers/index.ts";

const catalogCards: readonly AcCardDefinition[] = [...previewSet, ...officialCardData];

const allCardsById = indexCatalog(catalogCards);

export function getCard(id: string): AcCardDefinition {
  const card = allCardsById.get(id);
  if (!card) {
    throw new Error(`Unknown Alpha Clash card: ${id}`);
  }
  return card;
}

export function hasCard(id: string): boolean {
  return allCardsById.has(id);
}

export function allCards(): readonly AcCardDefinition[] {
  return catalogCards;
}

export { getPrintedCard } from "./printed-catalog.ts";
