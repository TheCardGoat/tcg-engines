import type {
  RiftboundCardDefinition,
  RiftboundCatalog,
  PopulatedRiftboundCatalog,
  RiftboundSetDefinition,
  RiftboundTranslationCatalog,
} from "@tcg/riftbound-types";
import { riftboundCardFaceUrl } from "./card-face-url.ts";
import { riftboundCatalog } from "./generated/riftbound-catalog.ts";
import { riftboundTranslations } from "./generated/riftbound-translations.ts";
import ptBR from "./locales/pt-BR.json" with { type: "json" };

export { riftboundCatalog, riftboundTranslations };
export {
  riftboundCardFaceAsset,
  riftboundCardFaceFilename,
  riftboundCardFaceSource,
  riftboundCardFaceUrl,
} from "./card-face-url.ts";
export { getRiftboundCardName } from "./card-names.ts";

/** Authored Brazilian Portuguese translations, separate from Riot's source catalog. */
export const riftboundPortugueseTranslations: RiftboundTranslationCatalog = {
  ...ptBR,
  schemaVersion: 1,
  game: "riftbound",
};

export const riftboundCardTranslationsByCanonicalId = new Map(
  (riftboundTranslations?.cards ?? []).map(
    (translation) => [translation.canonicalId, translation] as const,
  ),
);

export const allRiftboundCards: readonly RiftboundCardDefinition[] =
  riftboundCatalog?.cards.map((card) => ({
    ...card,
    printings: card.printings.map((printing) => ({
      ...printing,
      imageUrl: riftboundCardFaceUrl(printing.imageUrl),
    })),
  })) ?? [];
export const allRiftboundSets: readonly RiftboundSetDefinition[] = riftboundCatalog?.sets ?? [];

export const riftboundCardsByCanonicalId: ReadonlyMap<string, RiftboundCardDefinition> = new Map(
  allRiftboundCards.map((card) => [card.canonicalId, card]),
);
export const riftboundCardsByPrintingId: ReadonlyMap<string, RiftboundCardDefinition> = new Map(
  allRiftboundCards.flatMap((card) =>
    card.printings.map((printing) => [printing.id, card] as const),
  ),
);
export const riftboundCardsBySetCollectorNumber: ReadonlyMap<string, RiftboundCardDefinition> =
  new Map(
    allRiftboundCards.flatMap((card) =>
      card.printings.map(
        (printing) =>
          [
            `${printing.setCode.toUpperCase()}:${printing.collectorNumber.toUpperCase()}`,
            card,
          ] as const,
      ),
    ),
  );
export const riftboundSetsById: ReadonlyMap<string, RiftboundSetDefinition> = new Map(
  allRiftboundSets.map((set) => [set.id, set]),
);

export interface RiftboundCatalogIndex {
  cardsByCanonicalId: ReadonlyMap<string, RiftboundCardDefinition>;
  cardsByPrintingId: ReadonlyMap<string, RiftboundCardDefinition>;
  cardsBySetCollectorNumber: ReadonlyMap<string, RiftboundCardDefinition>;
  setsById: ReadonlyMap<string, RiftboundSetDefinition>;
  getCard(id: string): RiftboundCardDefinition | undefined;
  getSet(id: string): RiftboundSetDefinition | undefined;
  search(query: string): RiftboundCardDefinition[];
}

export function createRiftboundCatalogIndex(catalog: RiftboundCatalog): RiftboundCatalogIndex {
  const cardsByCanonicalId = new Map(
    catalog.cards.map((card) => [card.canonicalId, card] as const),
  );
  const cardsByPrintingId = new Map(
    catalog.cards.flatMap((card) => card.printings.map((printing) => [printing.id, card] as const)),
  );
  const cardsBySetCollectorNumber = new Map(
    catalog.cards.flatMap((card) =>
      card.printings.map(
        (printing) =>
          [
            `${printing.setCode.toUpperCase()}:${printing.collectorNumber.toUpperCase()}`,
            card,
          ] as const,
      ),
    ),
  );
  const setsById = new Map(catalog.sets.map((set) => [set.id, set] as const));
  const search = (query: string): RiftboundCardDefinition[] => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return [...catalog.cards];
    return catalog.cards.filter((card) => {
      const printing = card.printings[0];
      const fields = [
        card.name,
        card.cardType,
        card.rulesTextPlain,
        card.effectTextPlain,
        card.flavorText,
        ...card.domains,
        ...card.tags,
        ...card.keywords,
        printing?.setCode,
        printing?.collectorNumber,
      ];
      return fields.some((field) => field?.toLocaleLowerCase().includes(normalized));
    });
  };
  return {
    cardsByCanonicalId,
    cardsByPrintingId,
    cardsBySetCollectorNumber,
    setsById,
    getCard: (id) => cardsByCanonicalId.get(id) ?? cardsByPrintingId.get(id),
    getSet: (id) => setsById.get(id),
    search,
  };
}

export function getRiftboundCard(id: string): RiftboundCardDefinition | undefined {
  return riftboundCardsByCanonicalId.get(id) ?? riftboundCardsByPrintingId.get(id);
}

export function getRiftboundSet(id: string): RiftboundSetDefinition | undefined {
  return riftboundSetsById.get(id);
}

export function searchRiftboundCards(query: string): RiftboundCardDefinition[] {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return [...allRiftboundCards];
  return allRiftboundCards.filter((card) => {
    const printing = card.printings[0];
    const fields = [
      card.name,
      card.cardType,
      card.rulesTextPlain,
      ...(card.domains ?? []),
      ...(card.tags ?? []),
      ...(card.keywords ?? []),
      printing?.setCode,
      printing?.collectorNumber,
    ];
    return fields.some((field) => field?.toLocaleLowerCase().includes(normalized));
  });
}

export function assertProductionEligibleRiftboundCatalog(
  catalog: RiftboundCatalog = riftboundCatalog,
): asserts catalog is PopulatedRiftboundCatalog {
  if (
    !catalog.provenance ||
    !catalog.provenance.productionEligible ||
    !/^[a-f0-9]{64}$/.test(catalog.provenance.sha256)
  ) {
    throw new Error(
      "Riftbound production catalog is unavailable: official Card Gallery or versioned authenticated Riot API provenance is required.",
    );
  }
  let approved = false;
  try {
    const sourceUrl = new URL(catalog.provenance.sourceUrl);
    if (
      sourceUrl.protocol === "https:" &&
      !sourceUrl.username &&
      !sourceUrl.password &&
      !sourceUrl.port
    ) {
      approved =
        catalog.provenance.source === "riot-card-gallery"
          ? sourceUrl.hostname === "playriftbound.com" &&
            /^\/[a-z]{2}-[a-z]{2}\/card-gallery\/$/.test(sourceUrl.pathname) &&
            !sourceUrl.search &&
            !sourceUrl.hash
          : catalog.provenance.source === "riot-content-api" &&
            Boolean(catalog.provenance.sourceVersion) &&
            /^[a-z]+\.api\.riotgames\.com$/.test(sourceUrl.hostname) &&
            sourceUrl.pathname === "/riftbound/content/v1/contents";
    }
  } catch {
    // Malformed URLs cannot establish official provenance.
  }
  if (!approved) {
    throw new Error("Riftbound production catalog source is not an approved official URL.");
  }
}

export type {
  RiftboundCardDefinition,
  RiftboundCatalog,
  RiftboundSetDefinition,
  RiftboundTranslationCatalog,
} from "@tcg/riftbound-types";

export {
  getRiftboundCardTranslation,
  normalizeRiftboundLocale,
  resolveRiftboundCardText,
} from "./localization.ts";
