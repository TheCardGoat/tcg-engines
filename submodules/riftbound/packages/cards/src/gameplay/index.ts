import type { CardBehavior, GameplayCard, RiftboundCardTranslation } from "@tcg/riftbound-types";
import { legacyGameplay } from "./legacy.ts";
import { canonicalCards } from "./definitions.ts";
import { ruleTokens } from "./rule-tokens.ts";
import { officialGameplayCards } from "./official.ts";
import { gameplayMetadataCorrections } from "./corrections.ts";
import { getRiftboundCardTranslation } from "../localization.ts";
import { getRiftboundCardName } from "../card-names.ts";
export { ruleTokens, ruleTokenProvenance } from "./rule-tokens.ts";
export { gameplayMetadataCorrections } from "./corrections.ts";
export { gameplayProvenance } from "./official.ts";
export { canonicalCards } from "./definitions.ts";
export type { CanonicalCardDefinition } from "./definition.ts";
const definitionsByPrinting = new Map<string, (typeof canonicalCards)[number]>();
for (const definition of canonicalCards) {
  if (!definition.printings.includes(definition.id)) {
    throw new Error(`Canonical card ${definition.id} is missing its own printing`);
  }
  for (const id of definition.printings) {
    if (definitionsByPrinting.has(id)) throw new Error(`Duplicate card printing: ${id}`);
    definitionsByPrinting.set(id, definition);
  }
}
const officialIds = new Set(officialGameplayCards.map((card) => card.id));
for (const id of definitionsByPrinting.keys()) {
  if (!officialIds.has(id)) throw new Error(`Unknown card printing: ${id}`);
}
/** @deprecated Use the locale-aware display resolver from the cards package. */
export function getPortugueseGameplayTranslation(id: string): RiftboundCardTranslation | undefined {
  return getRiftboundCardTranslation(id, "pt-BR");
}
export const gameplayCards: readonly GameplayCard[] = [
  ...officialGameplayCards.map((card) => {
    const definition = definitionsByPrinting.get(card.id);
    if (!definition) throw new Error(`Missing canonical definition for printing: ${card.id}`);
    const behavior: CardBehavior | undefined =
      definition.behavior ??
      (!card.rulesText.trim() &&
      !card.effectText?.trim() &&
      (card.kind === "unit" || card.kind === "rune")
        ? { effects: [] }
        : undefined);
    const correction = gameplayMetadataCorrections[card.id];
    return {
      ...card,
      ...(correction?.tags ? { tags: correction.tags } : {}),
      ...(correction?.kind ? { kind: correction.kind } : {}),
      ...(correction?.domains ? { domains: correction.domains } : {}),
      ...(correction?.cost ? { cost: correction.cost } : {}),
      ...(correction?.might !== undefined ? { might: correction.might ?? undefined } : {}),
      ...(behavior ? { behavior } : {}),
    };
  }),
  ...ruleTokens,
];
export const gameplayCardsById: ReadonlyMap<string, GameplayCard> = new Map(
  gameplayCards.map((card) => [card.id, card]),
);
// Previews are addressable for local games only. Never count them as released printings.
export const previewCardsById = legacyGameplay(gameplayCardsById);
export const implementedCards = gameplayCards.filter((card) => card.behavior !== undefined);
export const unsupportedCards = gameplayCards.filter((card) => card.behavior === undefined);
/** Tournament rule 602.3.d.1. This textless field has no printed card or catalog entry. */
export const limitedBlankBattlefieldId = "limited:blank-battlefield";
const limitedBlankBattlefield: GameplayCard = {
  id: limitedBlankBattlefieldId,
  name: "Blank Battlefield",
  kind: "battlefield",
  domains: [],
  tags: [],
  champion: false,
  signature: false,
  token: false,
  cost: { energy: 0, power: 0, domains: [] },
  rulesText: "",
  behavior: { effects: [] },
  sourceUrl:
    "https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/861752822d217edf37d9febaeaf77a7d924c1bb6.pdf",
};
export function getGameplayCard(id: string): GameplayCard {
  if (id === limitedBlankBattlefieldId) return limitedBlankBattlefield;
  const card = gameplayCardsById.get(id) ?? previewCardsById.get(id);
  if (!card) throw new Error(`Unknown Riftbound card: ${id}`);
  return card;
}
export function getGameplayCardName(id: string): string {
  return getRiftboundCardName(id, getGameplayCard(id).name);
}
