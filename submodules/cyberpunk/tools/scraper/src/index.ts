import vm from "node:vm";
import { KNOWN_SET_CODES } from "@tcg/cyberpunk-types";
import { getCyberpunkArtIdForPrinting } from "@tcg/cyberpunk-cards";

import { load, type CheerioAPI } from "cheerio";

import type {
  CardDefinition,
  CardKeyword,
  CardPrinting,
  CardRarity,
  CardSet,
  PrintFinish,
  RawCardColor,
  RawCardPrinting,
  RawCardRecord,
  RawCardRuling,
  RawCardType,
  RawHighlightedLabel,
  TimingTrigger,
} from "@tcg/cyberpunk-types";

export const CYBERPUNK_TCG_BASE_URL = "https://cyberpunktcg.com";
export const NETDECK_API_BASE_URL = "https://api.netdeck.gg/api";
export const CYBERPUNK_TENANT_ID = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
export const CDN_BASE_URL = "https://cdn.tcg.online/public/cyberpunk/cards";

const TSR_SCRIPT_SELECTOR = 'script[id="$tsr-stream-barrier"]';
const DEFAULT_PAGE_SIZE = 100;
const OFFICIAL_SITE_CARD_FETCH_CONCURRENCY = 8;
type NodeSelection = ReturnType<CheerioAPI>;

class ApiRequestError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ApiRequestError";
  }
}

const RAW_COLOR_MAP = {
  Blue: "blue",
  Green: "green",
  Red: "red",
  Yellow: "yellow",
} as const satisfies Record<RawCardColor, CardDefinition["color"]>;

const RAW_TYPE_MAP = {
  Gear: "gear",
  Legend: "legend",
  Program: "program",
  Unit: "unit",
} as const satisfies Record<RawCardType, CardDefinition["type"]>;

const RAW_TRIGGER_MAP = {
  Attack: "attack",
  Call: "call",
  Flip: "flip",
  Play: "play",
} as const satisfies Record<string, TimingTrigger>;

const RAW_KEYWORD_MAP = {
  Adrenaline: "adrenaline",
  Blocker: "blocker",
  "Go Solo": "goSolo",
  Quick: "quick",
} as const satisfies Record<string, CardKeyword>;

const RAW_COLOR_VALUES = new Set<RawCardColor>(Object.keys(RAW_COLOR_MAP) as RawCardColor[]);
const RAW_TYPE_VALUES = new Set<RawCardType>(Object.keys(RAW_TYPE_MAP) as RawCardType[]);
const CANONICAL_CLASSIFICATIONS = [
  "Aldecado",
  "Arasaka",
  "Braindance",
  "Corpo",
  "Cyberware",
  "Doll",
  "Drone",
  "Extreme",
  "Ganger",
  "Implant",
  "Kang Tao",
  "Maine's Crew",
  "Maelstrom",
  "Medtech",
  "Merc",
  "Militech",
  "Mox",
  "Mystic",
  "NCPD",
  "Netrunner",
  "Nomad",
  "Overclocking",
  "Plan",
  "Quickhack",
  "Ripperdoc",
  "Raffen Shiv",
  "Rocker",
  "Rockerboy",
  "Samurai",
  "Tech",
  "Techie",
  "Trauma Team",
  "Valentino",
  "Tyger Claws",
  "Vehicle",
  "Voodoo Boys",
  "Weapon",
  "Zetatech",
];
const CANONICAL_CLASSIFICATION_MAP = new Map(
  CANONICAL_CLASSIFICATIONS.map((classification) => [classification.toUpperCase(), classification]),
);

type CatalogFetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface ScrapeCatalogOptions {
  apiBaseUrl?: string;
  siteBaseUrl?: string;
  tenantId?: string;
  fetchImpl?: CatalogFetch;
  requireFaqs?: boolean;
}

export interface ScrapedCatalogSnapshot {
  rawCards: RawCardRecord[];
  cards: CardDefinition[];
}

export interface DetailFallbackFields {
  slug: string;
  name: string | null;
  subname: string | null;
  displayName: string | null;
  color: RawCardColor | null;
  cardType: RawCardType | null;
  classifications: string[];
  keywords: RawHighlightedLabel[];
  cost: number | null;
  power: number | null;
  ram: number | null;
  rulesText: string | null;
  setName: string | null;
  setCode: string | null;
  printNumber: string | null;
  artist: string | null;
  imageUrl: string | null;
  sourceImageUrl: string | null;
  printings: DetailFallbackPrinting[];
}

export interface DetailFallbackPrinting {
  href: string;
  printing: string | null;
  collectorNumber: string;
  finish: PrintFinish;
  artist: string;
  isSelected: boolean;
}

export function loadDocument(html: string): CheerioAPI {
  return load(html);
}

export function extractTsrScript($: CheerioAPI): string | null {
  const script = $(TSR_SCRIPT_SELECTOR).last().html();
  const text = script?.trim();

  return text ? text : null;
}

export function parseRouterState(scriptText: string): Record<string, unknown> {
  const context: Record<string, unknown> = {
    console,
    document: {
      querySelectorAll() {
        return [];
      },
    },
    history: {
      state: {},
    },
    sessionStorage: {
      getItem() {
        return null;
      },
      removeItem() {},
      setItem() {},
    },
  };

  context.self = context;
  context.window = context;

  vm.runInNewContext(scriptText, context, {
    timeout: 1_000,
  });

  const tsrState = context.$_TSR;

  if (!isRecord(tsrState) || !isRecord(tsrState.router)) {
    throw new Error("TSR router state was not created by the extracted script.");
  }

  return tsrState.router;
}

export function extractCatalogSlugsFromRouter(router: unknown): string[] {
  const items = extractCatalogItemsFromRouter(router);
  const slugs = new Set<string>();

  for (const [index, item] of items.entries()) {
    const record = requireRecord(item, `catalog item ${index}`);
    slugs.add(requireString(record.slug, `catalog item ${index}.slug`));
  }

  return [...slugs].sort((left, right) => left.localeCompare(right));
}

export function extractCatalogSlugsFromDocument($: CheerioAPI): string[] {
  const slugs = new Set<string>();

  $('a[href^="/cards/"]').each((_, element) => {
    const href = $(element).attr("href");
    const match = href?.match(/^\/cards\/([^/?#]+)$/);

    if (match?.[1]) {
      slugs.add(match[1]);
    }
  });

  return [...slugs].sort((left, right) => left.localeCompare(right));
}

export function extractRawCardFromRouter(router: unknown): RawCardRecord {
  const matches = getRouterMatches(router);

  for (let index = matches.length - 1; index >= 0; index -= 1) {
    const match = requireRecord(matches[index], `router.matches[${index}]`);
    const data = match.l;

    if (!isRecord(data)) {
      continue;
    }

    if ("external_id" in data && "slug" in data && "card_type" in data) {
      return coerceRawCardRecord(data, `router.matches[${index}].l`);
    }
  }

  throw new Error("No raw card record was found in the TSR router state.");
}

export function extractDetailFallbackFields($: CheerioAPI): DetailFallbackFields {
  const heading = $("h1").first();
  const infoColumn = heading.closest("div.space-y-6");
  const headingBlock = infoColumn.find("div.flex.items-start.justify-between.gap-4").first();

  const name = readNodeText(heading);
  const subname = readNodeText(heading.siblings("p").first());
  const displayName = name ? (subname ? `${name} - ${subname}` : name) : null;

  const description = readAttribute($('meta[name="description"]').first(), "content");
  const metaCardInfo = parseMetaDescription(description);
  const typeText = readNodeText(headingBlock.find("span.chip-cyber").first());

  const rulesLabel = findFirstNodeByText($, infoColumn, "div.hud-label", (text) => {
    return text === "RULES TEXT";
  });
  const rulesText = readNodeText(rulesLabel.next("div"));

  const keywordLabel = findFirstNodeByText($, infoColumn, "div.hud-label", (text) => {
    return text.startsWith("KEYWORDS:");
  });
  const keywordText = readNodeText(keywordLabel);
  const keywords = parseKeywordLine(keywordText);

  const setValue = readLabeledValue($, "SET:");
  const { setCode, setName } = parseSetLine(setValue);

  const imageUrl =
    readAttribute($('meta[property="og:image"]').first(), "content") ??
    readAttribute($("div.aspect-card img, div.relative.aspect-card img").first(), "src");

  return {
    slug: slugFromCanonicalUrl(readCanonicalUrl($)),
    name,
    subname,
    displayName,
    color: metaCardInfo.color,
    cardType: parseRawCardType(typeText ?? metaCardInfo.cardType),
    classifications: readClassificationTexts($, infoColumn),
    keywords,
    cost: readStatValue($, infoColumn, "COST"),
    power: readStatValue($, infoColumn, "PWR"),
    ram: readStatValue($, infoColumn, "RAM"),
    rulesText,
    setName,
    setCode,
    printNumber: readLabeledValue($, "NUMBER:"),
    artist: readLabeledValue($, "ILLUSTRATED BY:"),
    imageUrl,
    sourceImageUrl: imageUrl ? stripUrlQuery(imageUrl) : null,
    printings: extractDetailFallbackPrintings($),
  };
}

export function extractDetailFallbackPrintings($: CheerioAPI): DetailFallbackPrinting[] {
  const printingsLabel = findFirstNodeByText($, $("body"), "div.hud-label-xs", (text) => {
    return /^\d+\s+PRINTINGS$/.test(text);
  });

  if (!printingsLabel.length) {
    return [];
  }

  const printings: DetailFallbackPrinting[] = [];

  printingsLabel
    .parent()
    .find('a[href^="/cards/"][href*="printing="]')
    .each((_, element) => {
      const link = $(element);
      const href = readAttribute(link, "href");
      const chip = link.find("span.chip-cyber").first();
      const chipText = readNodeText(chip);
      const parsedChip = parsePrintingChipText(chipText);
      const artist = readNodeText(link.find("span.hud-label-xs").last());

      if (!href || !parsedChip || !artist) {
        return;
      }

      printings.push({
        href,
        printing: parsePrintingQueryValue(href),
        collectorNumber: parsedChip.collectorNumber,
        finish: parsedChip.finish,
        artist,
        isSelected:
          link.attr("aria-current") === "page" ||
          link.attr("data-status") === "active" ||
          (link.attr("class") ?? "").split(/\s+/).includes("active") ||
          (chip.attr("class") ?? "").split(/\s+/).includes("chip-filled"),
      });
    });

  return printings;
}

/**
 * Canonical accent fold for slugs. Kept byte-compatible with the platform
 * slugify (`@tcg/shared/utils`): decompose, strip combining marks, lowercase,
 * drop punctuation, hyphenate whitespace/underscore runs.
 */
function canonicalSlugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_—-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Upstream slugifiers hyphenated combining marks instead of stripping them
 * ("Gilded Matón" → `gilded-mato-n`). Whenever a card name carries diacritics,
 * derive the stored slug from the canonical fold of its display name so the
 * catalog converges on accent-free slugs regardless of the upstream source.
 * Names without diacritics keep the upstream slug untouched (their punctuation
 * policy belongs to upstream).
 */
export function foldAccentMangledSlug(rawCard: RawCardRecord): RawCardRecord {
  const displayName = rawCard.display_name || rawCard.name;
  if (!/\p{M}/u.test(displayName.normalize("NFD"))) return rawCard;
  const slug = canonicalSlugify(displayName);
  if (!slug || slug === rawCard.slug) return rawCard;
  return { ...rawCard, slug };
}

export function normalizeCard(
  rawCard: RawCardRecord,
  historicalPrintings?: ReadonlyMap<string, CardPrinting>,
): CardDefinition {
  const timingTriggers: TimingTrigger[] = [];
  const keywords: CardKeyword[] = [];

  for (const label of rawCard.keywords) {
    const rawLabel = String(label);

    if (rawLabel in RAW_TRIGGER_MAP) {
      pushUnique(timingTriggers, RAW_TRIGGER_MAP[rawLabel as keyof typeof RAW_TRIGGER_MAP]);
      continue;
    }

    if (rawLabel in RAW_KEYWORD_MAP) {
      pushUnique(keywords, RAW_KEYWORD_MAP[rawLabel as keyof typeof RAW_KEYWORD_MAP]);
    }
  }

  const setCode = normalizeSetCode(rawCard.set.code);
  const printNumber =
    setCode === "spoiler"
      ? spoilerCollectorNumberFromSourceImageUrl(rawCard.source_image_url)
      : rawCard.print_number;
  const cdnImageUrl = buildCdnImageUrl(printNumber, setCode, rawCard.source_image_url);

  const baseCard = {
    id: rawCard.id,
    canonicalId: rawCard.slug,
    slug: rawCard.slug,
    name: rawCard.name,
    subname: rawCard.subname,
    displayName: rawCard.display_name,
    rulesText: rawCard.rules_text,
    flavorText: rawCard.flavor_text,
    description: rawCard.description,
    youtubeUrl: rawCard.youtube_url,
    sourceUrl: rawCard.source_url,
    color: RAW_COLOR_MAP[rawCard.color],
    classifications: rawCard.classifications.map((tag) => (tag === "Aldecaldo" ? "Aldecado" : tag)),
    set: normalizeSet(rawCard.set),
    printNumber,
    printings: rawCard.printings.map((printing) =>
      normalizePrinting(printing, setCode, historicalPrintings),
    ),
    selectedPrintingId: rawCard.selected_printing_id,
    artist: rawCard.artist,
    imageUrl: cdnImageUrl,
    rarity: rawCard.rarity,
    legality: rawCard.legality,
    hasSellTag: rawCard.is_eddiable,
    ram: rawCard.ram,
    timingTriggers,
    keywords,
    abilities: [],
    reminderText: [],
    ...normalizeRulings(rawCard),
  };

  switch (rawCard.card_type) {
    case "Legend":
      return {
        ...baseCard,
        type: "legend",
        cost: rawCard.cost,
        power: rawCard.power,
      };
    case "Unit":
      return {
        ...baseCard,
        type: "unit",
        cost: requireNumber(rawCard.cost, `${rawCard.slug}.cost`),
        power: requireNumber(rawCard.power, `${rawCard.slug}.power`),
      };
    case "Gear":
      return {
        ...baseCard,
        type: "gear",
        cost: requireNumber(rawCard.cost, `${rawCard.slug}.cost`),
        power: requireNumber(rawCard.power, `${rawCard.slug}.power`),
      };
    case "Program":
      if (rawCard.power !== null) {
        throw new Error(
          `Expected program ${rawCard.slug} to have null power, received ${rawCard.power}.`,
        );
      }

      return {
        ...baseCard,
        type: "program",
        cost: requireNumber(rawCard.cost, `${rawCard.slug}.cost`),
        power: null,
      };
  }
}

export async function fetchCatalogSlugs(options: ScrapeCatalogOptions = {}): Promise<string[]> {
  const apiBaseUrl = options.apiBaseUrl ?? NETDECK_API_BASE_URL;
  const tenantId = options.tenantId ?? CYBERPUNK_TENANT_ID;
  const fetchImpl = options.fetchImpl ?? fetch;
  const slugs: string[] = [];
  let offset = 0;

  for (;;) {
    const url = `${apiBaseUrl}/cards/cyberpunk?limit=${DEFAULT_PAGE_SIZE}&offset=${offset}`;
    const response = await fetchJson<{ items: unknown[]; total: number }>(url, fetchImpl, tenantId);

    for (const [index, item] of response.items.entries()) {
      const record = requireRecord(item, `cards[${offset + index}]`);
      slugs.push(requireString(record.slug, `cards[${offset + index}].slug`));
    }

    offset += response.items.length;

    if (offset >= response.total || response.items.length === 0) {
      break;
    }
  }

  return slugs.sort((left, right) => left.localeCompare(right));
}

export async function fetchAllRawCards(
  options: ScrapeCatalogOptions = {},
): Promise<RawCardRecord[]> {
  try {
    return await fetchAllRawCardsFromApi(options);
  } catch (error) {
    if (options.apiBaseUrl || !(error instanceof ApiRequestError)) {
      throw error;
    }

    return fetchAllRawCardsFromOfficialSite(options);
  }
}

async function fetchAllRawCardsFromApi(
  options: ScrapeCatalogOptions = {},
): Promise<RawCardRecord[]> {
  const apiBaseUrl = options.apiBaseUrl ?? NETDECK_API_BASE_URL;
  const tenantId = options.tenantId ?? CYBERPUNK_TENANT_ID;
  const fetchImpl = options.fetchImpl ?? fetch;
  const catalogCards: RawCardRecord[] = [];
  let expected: number | undefined;
  let offset = 0;

  for (;;) {
    const url = `${apiBaseUrl}/cards/cyberpunk?limit=${DEFAULT_PAGE_SIZE}&offset=${offset}`;
    const response = await fetchJson<{ items: unknown[]; total: number }>(url, fetchImpl, tenantId);

    expected ??= response.total;
    if (
      !Number.isSafeInteger(expected) ||
      expected <= 0 ||
      expected !== response.total ||
      !Array.isArray(response.items) ||
      !response.items.length ||
      offset + response.items.length > expected
    ) {
      throw new Error("Incomplete or inconsistent Cyberpunk card page at offset " + offset);
    }
    for (const [index, item] of response.items.entries()) {
      catalogCards.push(coerceRawCardRecord(item, `cards[${offset + index}]`));
    }

    offset += response.items.length;

    if (offset >= response.total || response.items.length === 0) {
      break;
    }
  }

  return Promise.all(catalogCards.map((card) => fetchRawCard(card.slug, options)));
}

async function fetchAllRawCardsFromOfficialSite(
  options: ScrapeCatalogOptions = {},
): Promise<RawCardRecord[]> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const siteBaseUrl = options.siteBaseUrl ?? CYBERPUNK_TCG_BASE_URL;
  const catalogHtml = await fetchText(`${siteBaseUrl}/cards`, fetchImpl);
  const $ = loadDocument(catalogHtml);
  const scriptText = extractTsrScript($);
  const slugs = extractOfficialSiteCatalogSlugs($, scriptText);

  const rawCards: RawCardRecord[] = [];

  for (let index = 0; index < slugs.length; index += OFFICIAL_SITE_CARD_FETCH_CONCURRENCY) {
    const chunk = slugs.slice(index, index + OFFICIAL_SITE_CARD_FETCH_CONCURRENCY);
    const results = await Promise.allSettled(
      chunk.map((slug) => fetchRawCardFromOfficialSite(slug, options)),
    );
    const failures = results
      .map((result, resultIndex) => ({ result, slug: chunk[resultIndex]! }))
      .filter(
        (entry): entry is { result: PromiseRejectedResult; slug: string } =>
          entry.result.status === "rejected",
      );

    if (failures.length > 0) {
      throw new Error(
        `Official Cyberpunk card scrape failed for ${failures
          .map(({ slug, result }) => `${slug}: ${formatError(result.reason)}`)
          .join("; ")}`,
      );
    }

    rawCards.push(
      ...results.map((result) => (result as PromiseFulfilledResult<RawCardRecord>).value),
    );
  }

  return rawCards;
}

function extractOfficialSiteCatalogSlugs($: CheerioAPI, scriptText: string | null): string[] {
  if (!scriptText) {
    return extractCatalogSlugsFromDocument($);
  }

  try {
    return extractCatalogSlugsFromRouter(parseRouterState(scriptText));
  } catch {
    return extractCatalogSlugsFromDocument($);
  }
}

async function fetchRawCardFromOfficialSite(
  slug: string,
  options: ScrapeCatalogOptions = {},
): Promise<RawCardRecord> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const siteBaseUrl = options.siteBaseUrl ?? CYBERPUNK_TCG_BASE_URL;
  const html = await fetchText(`${siteBaseUrl}/cards/${encodeURIComponent(slug)}`, fetchImpl);
  const $ = loadDocument(html);
  const scriptText = extractTsrScript($);

  if (!scriptText) {
    throw new Error(`Official card page ${slug} did not include TSR state.`);
  }

  return extractRawCardFromRouter(parseRouterState(scriptText));
}

export async function fetchRawCard(
  slug: string,
  options: ScrapeCatalogOptions = {},
): Promise<RawCardRecord> {
  const apiBaseUrl = options.apiBaseUrl ?? NETDECK_API_BASE_URL;
  const tenantId = options.tenantId ?? CYBERPUNK_TENANT_ID;
  const fetchImpl = options.fetchImpl ?? fetch;
  const url = `${apiBaseUrl}/cards/cyberpunk/${encodeURIComponent(slug)}`;
  const data = await fetchJson<unknown>(url, fetchImpl, tenantId);

  return coerceRawCardRecord(data, `card:${slug}`);
}

/** Report all outstanding appearance reviews in one pass. No signed image URLs. */
export function unreviewedPrintings(cards: readonly RawCardRecord[]): string[] {
  return cards
    .flatMap((card) =>
      card.printings.flatMap((printing) =>
        getCyberpunkArtIdForPrinting(printing.id)
          ? []
          : [[card.slug, printing.set.code, printing.collector_number, printing.id].join("\t")],
      ),
    )
    .sort();
}

export async function scrapeCatalog(
  options: ScrapeCatalogOptions = {},
): Promise<ScrapedCatalogSnapshot> {
  const scrapedCards = (await fetchAllRawCards(options)).map(foldAccentMangledSlug);
  let rawCards: RawCardRecord[];
  try {
    rawCards = attachCardFaqs(scrapedCards, await fetchCardFaqs(options));
  } catch (error) {
    if (options.requireFaqs || options.apiBaseUrl || !(error instanceof ApiRequestError))
      throw error;
    // The official-site card records already carry their detail rulings.
    // Preserve those when the optional Netdeck FAQ feed is unavailable.
    console.warn(
      `Netdeck card FAQ feed unavailable; the scraped catalog will omit its card FAQs: ${error.message}`,
    );
    rawCards = scrapedCards;
  }

  rawCards.sort((left, right) => left.slug.localeCompare(right.slug));

  assertUnique(rawCards, "id", (card) => card.id);
  assertUnique(rawCards, "external_id", (card) => card.external_id);
  // Accent folding can converge a retail slug onto the same slug as a spoiler
  // printing of the same card; slugs only have to be unique within a set (the
  // merged card layer unions cross-set printings onto one canonical entry).
  assertUnique(rawCards, "slug within set", (card) => `${card.set.code}:${card.slug}`);

  const missing = unreviewedPrintings(rawCards);
  if (missing.length) {
    throw new Error(
      "Missing reviewed Cyberpunk artwork metadata for " +
        missing.length +
        " printings:\n" +
        missing.join("\n"),
    );
  }
  const cards = rawCards.map((card) => normalizeCard(card));

  assertUnique(cards, "id", (card) => card.id);
  assertUnique(cards, "slug within set", (card) => `${card.set.code}:${card.slug}`);

  return {
    rawCards,
    cards,
  };
}

export function attachCardFaqs(
  rawCards: readonly RawCardRecord[],
  faqs: ReadonlyMap<string, readonly RawCardRuling[]>,
): RawCardRecord[] {
  const cardIds = new Set(rawCards.map((card) => card.external_id));
  const unmatchedFaqs = [...faqs.keys()].filter((id) => !cardIds.has(id));
  if (unmatchedFaqs.length > 0) {
    throw new Error(`Card FAQs did not match catalog cards: ${unmatchedFaqs.join(", ")}`);
  }

  const canonicalBySlug = new Map<string, RawCardRecord>();
  for (const card of rawCards) {
    const current = canonicalBySlug.get(card.slug);
    if (
      !current ||
      (SET_PRIORITY[card.set.code] ?? Infinity) < (SET_PRIORITY[current.set.code] ?? Infinity)
    ) {
      canonicalBySlug.set(card.slug, card);
    }
  }
  const faqsBySlug = new Map<string, RawCardRuling[]>();
  for (const [externalId, cardFaqs] of faqs) {
    const slug = rawCards.find((card) => card.external_id === externalId)?.slug;
    if (!slug) continue;
    faqsBySlug.set(slug, [...(faqsBySlug.get(slug) ?? []), ...cardFaqs]);
  }

  return rawCards.map((card) => {
    const cardFaqs =
      card === canonicalBySlug.get(card.slug) ? faqsBySlug.get(card.slug) : undefined;

    const { rulings: existingRulings, ...other } = card;
    const rulings = new Map(
      (existingRulings ?? [])
        .filter((ruling) => ruling.kind !== "faq" || ruling.card_printing_id != null)
        .map((ruling) => [ruling.id, ruling]),
    );
    for (const faq of cardFaqs ?? []) rulings.set(faq.id, faq);
    return { ...other, ...(rulings.size ? { rulings: [...rulings.values()] } : {}) };
  });
}

function normalizeRulings(raw: RawCardRecord): Pick<CardDefinition, "rulings"> {
  if (!raw.rulings?.length) return {};
  return {
    rulings: raw.rulings.map((ruling) => ({
      id: ruling.id,
      kind: ruling.kind,
      question: ruling.question,
      answer: ruling.answer,
      languageCode: ruling.language_code,
      cardPrintingId: ruling.card_printing_id,
      source: ruling.source,
      rulingDate: ruling.ruling_date,
    })),
  };
}

/** Replace only ruling fields in an existing catalog snapshot. */
export function refreshCatalogFaqsOnly(
  existingSnapshot: ScrapedCatalogSnapshot,
  faqs: ReadonlyMap<string, readonly RawCardRuling[]>,
): ScrapedCatalogSnapshot {
  const rawCards = attachCardFaqs(existingSnapshot.rawCards, faqs);
  const rawById = new Map(rawCards.map((card) => [card.id, card]));
  const cards = existingSnapshot.cards.map((card) => {
    const raw = rawById.get(card.id);
    if (!raw) throw new Error(`No raw card found for ${card.id}.`);
    const other = { ...card };
    delete other.rulings;
    return { ...other, ...normalizeRulings(raw) };
  });
  return { rawCards, cards };
}

/** Card FAQs are loaded after the detail page from a separate Netdeck feed. */
export async function fetchCardFaqs(
  options: ScrapeCatalogOptions = {},
): Promise<Map<string, RawCardRuling[]>> {
  const apiBaseUrl = options.apiBaseUrl ?? NETDECK_API_BASE_URL;
  const tenantId = options.tenantId ?? CYBERPUNK_TENANT_ID;
  const fetchImpl = options.fetchImpl ?? fetch;
  const url = `${apiBaseUrl}/faqs/cyberpunk?scope=card`;
  const response = await fetchJson<unknown>(url, fetchImpl, tenantId);
  const record = requireRecord(response, "card FAQs");
  if (!Array.isArray(record.items)) throw new Error("Expected card FAQs.items to be an array.");
  const total = requireNumber(record.total, "card FAQs.total");
  if (record.items.length !== total) {
    throw new Error(`Card FAQ feed is incomplete: received ${record.items.length} of ${total}.`);
  }

  const faqs = new Map<string, Array<{ sortOrder: number; ruling: RawCardRuling }>>();
  const ids = new Set<string>();
  for (const [index, item] of record.items.entries()) {
    const context = `card FAQs.items[${index}]`;
    const faq = requireRecord(item, context);
    const id = requireString(faq.id, `${context}.id`);
    if (ids.has(id)) throw new Error(`Duplicate card FAQ id: ${id}`);
    ids.add(id);
    if (requireString(faq.scope, `${context}.scope`) !== "card") {
      throw new Error(`Unexpected FAQ scope at ${context}.`);
    }
    const card = requireRecord(faq.card, `${context}.card`);
    const externalId = requireString(card.external_id, `${context}.card.external_id`);
    const sortOrder = requireNumber(faq.sort_order, `${context}.sort_order`);
    const ruling: RawCardRuling = {
      id,
      kind: "faq",
      question: requireString(faq.question, `${context}.question`),
      answer: requireString(faq.answer, `${context}.answer`),
      language_code: "en",
      card_printing_id: null,
      source: null,
      ruling_date: readOptionalNullableString(faq.published_at, `${context}.published_at`),
    };
    const cardFaqs = faqs.get(externalId) ?? [];
    cardFaqs.push({ sortOrder, ruling });
    faqs.set(externalId, cardFaqs);
  }
  return new Map(
    [...faqs].map(([externalId, cardFaqs]) => [
      externalId,
      cardFaqs.toSorted((a, b) => a.sortOrder - b.sortOrder).map(({ ruling }) => ruling),
    ]),
  );
}

export function formatGeneratedCardsModule(snapshot: ScrapedCatalogSnapshot): string {
  const rawCardsTs = toTs(snapshot.rawCards);
  const cardsTs = toTs(snapshot.cards.map(omitPrintedNullCardProperties));

  return `// This file is generated by @tcg/cyberpunk-scraper. Do not edit manually.
import type { CardDefinition, RawCardRecord } from "@tcg/cyberpunk-types";

export const rawCards = ${rawCardsTs} satisfies RawCardRecord[];

export const cards = ${cardsTs} satisfies CardDefinition[];
`;
}

function toTs(value: unknown): string {
  return JSON.stringify(value, null, 2).replace(/"([A-Za-z0-9_]+)":/g, "$1:");
}

const OMITTED_NULL_GENERATED_CARD_PROPERTIES = [
  "subname",
  "rulesText",
  "flavorText",
  "description",
  "youtubeUrl",
  "sourceUrl",
  "selectedPrintingId",
] as const;

function omitPrintedNullCardProperties(card: CardDefinition): Partial<CardDefinition> {
  const generatedCard: Record<string, unknown> = { ...card };

  for (const property of OMITTED_NULL_GENERATED_CARD_PROPERTIES) {
    if (generatedCard[property] === null) {
      delete generatedCard[property];
    }
  }

  return generatedCard as Partial<CardDefinition>;
}

export function preserveStableCardIds(
  snapshot: ScrapedCatalogSnapshot,
  existingSnapshot: ScrapedCatalogSnapshot,
): ScrapedCatalogSnapshot {
  const rawIds = buildStableIdMap(
    existingSnapshot.rawCards.filter(isLegacyRawCard),
    rawCardIdentityKeys,
  );
  const cardIds = buildStableIdMap(existingSnapshot.cards.filter(isLegacyCard), cardIdentityKeys);

  return {
    rawCards: snapshot.rawCards.map((card) => {
      return {
        ...card,
        id: readStableId(rawIds, rawCardIdentityKeys(card)) ?? card.id,
      };
    }),
    cards: snapshot.cards.map((card) => {
      return {
        ...card,
        id: readStableId(cardIds, cardIdentityKeys(card)) ?? card.id,
      };
    }),
  };
}

function isLegacyRawCard(card: RawCardRecord): boolean {
  return card.set.code === "alpha" || card.set.code === "spoiler" || card.set.code === "promo";
}

function isLegacyCard(card: CardDefinition): boolean {
  return card.set.code === "alpha" || card.set.code === "spoiler" || card.set.code === "promo";
}

function extractCatalogItemsFromRouter(router: unknown): unknown[] {
  const matches = getRouterMatches(router);

  for (let index = matches.length - 1; index >= 0; index -= 1) {
    const match = requireRecord(matches[index], `router.matches[${index}]`);
    const data = match.l;

    if (!isRecord(data)) {
      continue;
    }

    const results = data.results;

    if (isRecord(results) && Array.isArray(results.items)) {
      return results.items;
    }

    if (Array.isArray(data.cards)) {
      return data.cards;
    }
  }

  throw new Error("No catalog items array was found in the TSR router state.");
}

function getRouterMatches(router: unknown): unknown[] {
  const record = requireRecord(router, "router");

  if (!Array.isArray(record.matches)) {
    throw new Error("TSR router state did not include a matches array.");
  }

  return record.matches;
}

function normalizeSet(rawSet: { code: string; name: string }): CardSet {
  return {
    code: normalizeSetCode(rawSet.code) as CardSet["code"],
    name: rawSet.name,
  };
}

function normalizeSetCode(code: string): string {
  const trimmed = code.trim();
  const known = KNOWN_SET_CODES.find((set) => set.toLowerCase() === trimmed.toLowerCase());
  if (known) return known;
  if (/^PRM\d+$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return trimmed.toLowerCase();
}

function buildStableIdMap<T extends { id: string }>(
  cards: readonly T[],
  readKeys: (card: T) => string[],
): Map<string, string> {
  const ids = new Map<string, string>();

  for (const card of cards) {
    for (const key of readKeys(card)) {
      if (!ids.has(key)) {
        ids.set(key, card.id);
      }
    }
  }

  return ids;
}

function readStableId(ids: ReadonlyMap<string, string>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const id = ids.get(key);

    if (id) {
      return id;
    }
  }

  return null;
}

function rawCardIdentityKeys(card: RawCardRecord): string[] {
  return [
    `slug:${card.set.code}:${card.slug}`,
    `external:${card.external_id}`,
    `display:${card.set.code}:${card.display_name}`,
    `name:${card.set.code}:${card.card_type}:${card.name}`,
  ];
}

function cardIdentityKeys(card: CardDefinition): string[] {
  return [
    `slug:${card.set.code}:${card.slug}`,
    `display:${card.set.code}:${card.displayName}`,
    `name:${card.set.code}:${card.type}:${card.name}`,
  ];
}

function normalizePrinting(
  rawPrinting: RawCardPrinting,
  setCode: string,
  historicalPrintings?: ReadonlyMap<string, CardPrinting>,
): CardPrinting {
  const collectorNumber =
    setCode === "spoiler"
      ? spoilerCollectorNumberFromSourceImageUrl(rawPrinting.source_image_url)
      : rawPrinting.collector_number;
  const normalizedCollectorNumber = collectorNumber
    .toLowerCase()
    .replace(/^\u03b1/, "a")
    .replace(/^\u03b2/, "b");

  const artId = getCyberpunkArtIdForPrinting(rawPrinting.id);
  if (!artId) {
    const historical = historicalPrintings?.get(rawPrinting.id);
    if (historical) return historical;
    throw new Error(`Missing reviewed Cyberpunk artwork metadata for printing ${rawPrinting.id}`);
  }

  return {
    id: rawPrinting.id,
    artId,
    collectorNumber,
    setCode: rawPrinting.set.code as CardPrinting["setCode"],
    rarity: rawPrinting.rarity ?? "",
    imageUrl: `${CDN_BASE_URL}/${rawPrinting.set.code}/${normalizedCollectorNumber}.webp`,
  };
}

async function fetchJson<TResult>(
  url: string,
  fetchImpl: CatalogFetch,
  tenantId: string,
): Promise<TResult> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      headers: {
        "Content-Type": "application/json",
        "X-Tenant-ID": tenantId,
      },
    });
  } catch (error) {
    throw new ApiRequestError(`API request failed for ${url}: ${formatError(error)}`, {
      cause: error,
    });
  }

  if (!response.ok) {
    throw new ApiRequestError(
      `API request failed for ${url}: ${response.status} ${response.statusText}`,
    );
  }

  return response.json() as Promise<TResult>;
}

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function fetchText(url: string, fetchImpl: CatalogFetch): Promise<string> {
  const response = await fetchImpl(url);

  if (!response.ok) {
    throw new Error(`Request failed for ${url}: ${response.status} ${response.statusText}`);
  }

  return response.text();
}

function assertUnique<T>(items: readonly T[], label: string, readValue: (item: T) => string) {
  const seen = new Set<string>();

  for (const item of items) {
    const value = readValue(item);

    if (seen.has(value)) {
      throw new Error(`Duplicate ${label} detected: ${value}`);
    }

    seen.add(value);
  }
}

function parseMetaDescription(description: string | null): {
  color: RawCardColor | null;
  cardType: RawCardType | null;
} {
  if (!description) {
    return {
      color: null,
      cardType: null,
    };
  }

  const match = description.match(/,\s+a\s+([A-Za-z]+)\s+([A-Za-z]+),/);

  return {
    color: parseRawCardColor(match?.[1] ?? null),
    cardType: parseRawCardType(match?.[2] ?? null),
  };
}

function readClassificationTexts($: CheerioAPI, infoColumn: NodeSelection): string[] {
  const classifications: string[] = infoColumn
    .children("div")
    .eq(1)
    .find("span.chip-cyber")
    .toArray()
    .map((element) => canonicalizeClassification(normalizeText($(element).text())))
    .filter((value) => value.length > 0);

  return [...new Set(classifications)];
}

function parseKeywordLine(text: string | null): RawHighlightedLabel[] {
  if (!text) {
    return [];
  }

  const [, valueText] = text.split("KEYWORDS:");

  if (!valueText) {
    return [];
  }

  return valueText
    .split(",")
    .map((part) => normalizeText(part))
    .filter(Boolean);
}

function parsePrintingChipText(text: string | null): {
  collectorNumber: string;
  finish: PrintFinish;
} | null {
  if (!text) {
    return null;
  }

  const match = normalizeText(text).match(/^(.+?)\s+([A-Za-z]+)$/);

  if (!match) {
    return null;
  }

  const finish = parsePrintFinish(match[2]);

  if (!finish) {
    return null;
  }

  return {
    collectorNumber: normalizeCollectorNumber(match[1]),
    finish,
  };
}

function parsePrintFinish(value: string): PrintFinish | null {
  const normalizedValue = value.toLowerCase();

  return normalizedValue === "foil" || normalizedValue === "standard" ? normalizedValue : null;
}

function parsePrintingQueryValue(href: string): string | null {
  try {
    const printing = new URL(href, CYBERPUNK_TCG_BASE_URL).searchParams.get("printing");

    return printing ? normalizeCollectorNumber(printing) : null;
  } catch {
    return null;
  }
}

function normalizeCollectorNumber(value: string): string {
  return normalizeText(value).replace(/^Α/, "α");
}

function readCanonicalUrl($: CheerioAPI): string | null {
  return readAttribute($('link[rel="canonical"]').first(), "href");
}

function slugFromCanonicalUrl(url: string | null): string {
  if (!url) {
    return "";
  }

  const match = url.match(/\/cards\/([^/?#]+)/);

  return match?.[1] ?? "";
}

const SET_PRIORITY: Record<string, number> = {
  welcometonightcityretail: 1,
  "welcometonightcityretail-fr": 2,
  theheistretailstarterdeck: 2,
  embracingpowerretailstarterdeck: 3,
  boxtoppersretail: 4,
  welcometonightcitybeta: 5,
  theheistbetastarterdeck: 6,
  embracingpowerbetastarterdeck: 7,
  boxtoppersbeta: 8,
  alpha: 9,
  promo: 10,
  spoiler: 11,
};

export function deduplicateRawCardsById(rawCards: readonly RawCardRecord[]): RawCardRecord[] {
  const groups = new Map<string, RawCardRecord[]>();
  for (const card of rawCards) {
    const list = groups.get(card.id) ?? [];
    list.push(card);
    groups.set(card.id, list);
  }

  const deduped: RawCardRecord[] = [];
  for (const group of groups.values()) {
    if (group.length === 1) {
      deduped.push(group[0]);
      continue;
    }

    const primary = group.reduce((best, card) => {
      const bestPriority = SET_PRIORITY[best.set.code] ?? Infinity;
      const cardPriority = SET_PRIORITY[card.set.code] ?? Infinity;
      return cardPriority < bestPriority ? card : best;
    }, group[0]);

    const printingsById = new Map<string, RawCardPrinting>();
    for (const card of group) {
      for (const printing of card.printings) {
        if (!printingsById.has(printing.id)) {
          printingsById.set(printing.id, printing);
        }
      }
    }

    const mergedPrintings = [...printingsById.values()].sort((left, right) => {
      const leftPriority = SET_PRIORITY[left.set.code] ?? Infinity;
      const rightPriority = SET_PRIORITY[right.set.code] ?? Infinity;
      if (leftPriority !== rightPriority) {
        return leftPriority - rightPriority;
      }
      return left.collector_number.localeCompare(right.collector_number);
    });

    const rulingsById = new Map<string, RawCardRuling>();
    for (const card of group) {
      for (const ruling of card.rulings ?? []) {
        if (!rulingsById.has(ruling.id)) {
          rulingsById.set(ruling.id, ruling);
        }
      }
    }

    deduped.push({
      ...primary,
      printings: mergedPrintings,
      ...(rulingsById.size ? { rulings: [...rulingsById.values()] } : {}),
    });
  }

  return deduped.sort((left, right) => {
    return `${left.set.code}:${left.slug}`.localeCompare(`${right.set.code}:${right.slug}`);
  });
}

function stripUrlQuery(url: string): string {
  const [withoutQuery] = url.split("?");
  return withoutQuery;
}

function normalizeCollectorNumberForFilename(collectorNumber: string): string {
  return `${collectorNumber.trim().replace(/^α/i, "a").replace(/^β/i, "b").toLowerCase()}.webp`;
}

function spoilerCollectorNumberFromSourceImageUrl(sourceImageUrl: string): string {
  const cleanUrl = sourceImageUrl.split("?")[0] ?? sourceImageUrl;
  const basename = cleanUrl.split("/").pop() ?? "";
  const normalized = basename
    .replace(/^Α/i, "a")
    .replace(/^α/i, "a")
    .replace(/^Β/i, "b")
    .replace(/^β/i, "b")
    .toLowerCase()
    .replace(/\.webp$/, "");

  return normalized.startsWith("b") ? normalized.slice(1) : normalized;
}

function filenameFromSourceImageUrl(sourceImageUrl: string, setCode: string): string {
  if (setCode === "spoiler") {
    return `${spoilerCollectorNumberFromSourceImageUrl(sourceImageUrl)}.webp`;
  }

  const cleanUrl = sourceImageUrl.split("?")[0] ?? sourceImageUrl;
  const basename = cleanUrl.split("/").pop() ?? "";
  const normalized = basename
    .replace(/^Α/i, "a")
    .replace(/^α/i, "a")
    .replace(/^Β/i, "b")
    .replace(/^β/i, "b")
    .toLowerCase();

  return normalized;
}

function buildCdnImageUrl(
  collectorNumber: string,
  setCode: string,
  sourceImageUrl: string | null,
): string {
  const filename =
    setCode === "spoiler" && sourceImageUrl
      ? filenameFromSourceImageUrl(sourceImageUrl, setCode)
      : normalizeCollectorNumberForFilename(collectorNumber);
  return `${CDN_BASE_URL}/${setCode}/${filename}`;
}

function readLabeledValue($: CheerioAPI, label: string): string | null {
  const labelNode = findFirstNodeByText($, $("body"), "span.text-muted-foreground", (text) => {
    return text === label;
  });

  const valueNode = labelNode.parent().find("span.font-medium").first();
  return readNodeText(valueNode);
}

function parseSetLine(value: string | null): {
  setCode: string | null;
  setName: string | null;
} {
  if (!value) {
    return {
      setCode: null,
      setName: null,
    };
  }

  const match = value.match(/^(.*?)\s*\((.*?)\)$/);

  if (!match) {
    return {
      setCode: null,
      setName: value,
    };
  }

  return {
    setCode: normalizeSetCode(match[2]),
    setName: match[1].trim(),
  };
}

function readStatValue($: CheerioAPI, scope: NodeSelection, label: string): number | null {
  const labelNode = findFirstNodeByText($, scope, "span.hud-label", (text) => {
    return text === label;
  });

  if (!labelNode.length) {
    return null;
  }

  const siblingLabels: string[] = labelNode
    .parent()
    .find("span.hud-label")
    .toArray()
    .map((element) => normalizeText($(element).text()))
    .filter((value) => value.length > 0);

  for (let index = siblingLabels.length - 1; index >= 0; index -= 1) {
    const value = parseOptionalNumber(siblingLabels[index]);

    if (value !== null) {
      return value;
    }
  }

  return null;
}

function coerceRawCardRecord(value: unknown, context: string): RawCardRecord {
  const record = requireRecord(value, context);
  const imageUrl = stripUrlQuery(requireString(record.image_url, `${context}.image_url`));
  const sourceImageUrl = stripUrlQuery(
    requireString(record.source_image_url, `${context}.source_image_url`),
  );

  return {
    id: requireString(record.id, `${context}.id`),
    external_id: requireString(record.external_id, `${context}.external_id`),
    name: requireString(record.name, `${context}.name`),
    subname: requireNullableString(record.subname, `${context}.subname`),
    display_name: requireString(record.display_name, `${context}.display_name`),
    slug: requireString(record.slug, `${context}.slug`),
    rules_text: requireNullableString(record.rules_text, `${context}.rules_text`),
    flavor_text: requireNullableString(record.flavor_text, `${context}.flavor_text`),
    description: readOptionalNullableString(record.description, `${context}.description`),
    youtube_url: readOptionalNullableString(record.youtube_url, `${context}.youtube_url`),
    source_url: readOptionalNullableString(record.source_url, `${context}.source_url`),
    set: coerceRawSet(record.set, `${context}.set`),
    rarity: requireNullableString(record.rarity, `${context}.rarity`) as CardRarity | null,
    image_url: imageUrl,
    source_image_url: sourceImageUrl,
    color: requireRawCardColor(record.color, `${context}.color`),
    card_type: requireRawCardType(record.card_type, `${context}.card_type`),
    is_eddiable: requireBoolean(record.is_eddiable, `${context}.is_eddiable`),
    classifications: requireStringArray(record.classifications, `${context}.classifications`),
    keywords: requireStringArray(record.keywords, `${context}.keywords`),
    cost: requireNullableNumber(record.cost, `${context}.cost`),
    power: requireNullableNumber(record.power, `${context}.power`),
    ram: requireNullableNumber(record.ram, `${context}.ram`),
    artist: requireString(record.artist, `${context}.artist`),
    print_number: requireString(record.print_number, `${context}.print_number`),
    printings: coerceRawPrintings(record.printings, `${context}.printings`),
    selected_printing_id: requireNullableString(
      record.selected_printing_id,
      `${context}.selected_printing_id`,
    ),
    legality: requireString(record.legality, `${context}.legality`) as RawCardRecord["legality"],
    ...(record.rulings == null
      ? {}
      : { rulings: coerceRawRulings(record.rulings, `${context}.rulings`) }),
  };
}

function coerceRawRulings(value: unknown, context: string): RawCardRuling[] {
  if (!Array.isArray(value)) {
    throw new Error(`Expected ${context} to be an array.`);
  }

  return value.map((entry, index): RawCardRuling => {
    const rulingContext = `${context}[${index}]`;
    const record = requireRecord(entry, rulingContext);
    const kind = requireString(record.kind, `${rulingContext}.kind`);
    if (kind !== "faq" && kind !== "errata") {
      throw new Error(`Unexpected ruling kind for ${rulingContext}: ${kind}`);
    }

    return {
      id: requireString(record.id, `${rulingContext}.id`),
      kind,
      question: readOptionalNullableString(record.question, `${rulingContext}.question`),
      answer: requireString(record.answer, `${rulingContext}.answer`),
      language_code: requireString(record.language_code, `${rulingContext}.language_code`),
      card_printing_id: readOptionalNullableString(
        record.card_printing_id,
        `${rulingContext}.card_printing_id`,
      ),
      source: readOptionalNullableString(record.source, `${rulingContext}.source`),
      ruling_date: readOptionalNullableString(record.ruling_date, `${rulingContext}.ruling_date`),
    };
  });
}

function coerceRawSet(value: unknown, context: string): RawCardRecord["set"] {
  const record = requireRecord(value, context);

  return {
    code: requireString(record.code, `${context}.code`) as RawCardRecord["set"]["code"],
    name: requireString(record.name, `${context}.name`),
  };
}

function coerceRawPrintings(value: unknown, context: string): RawCardRecord["printings"] {
  if (!Array.isArray(value)) {
    throw new Error(`Expected ${context} to be an array.`);
  }

  return value.map((entry, index): RawCardPrinting => {
    const record = requireRecord(entry, `${context}[${index}]`);

    return {
      id: requireString(record.id, `${context}[${index}].id`),
      collector_number: requireString(
        record.collector_number,
        `${context}[${index}].collector_number`,
      ),
      image_url: stripUrlQuery(requireString(record.image_url, `${context}[${index}].image_url`)),
      source_image_url: stripUrlQuery(
        requireString(record.source_image_url, `${context}[${index}].source_image_url`),
      ),
      set: coerceRawSet(record.set, `${context}[${index}].set`),
      rarity: requireNullableString(
        record.rarity,
        `${context}[${index}].rarity`,
      ) as CardRarity | null,
      finish: coercePrintFinish(record.finish, `${context}[${index}].finish`),
      artist: readOptionalNullableString(record.artist, `${context}[${index}].artist`) ?? "Unknown",
      ...(typeof record.language === "string" && { language: record.language }),
      ...(typeof record.localized_name === "string" && { localized_name: record.localized_name }),
      ...(typeof record.official_rules_text === "string" && {
        official_rules_text: record.official_rules_text,
      }),
      ...(typeof record.printed_rules_text === "string" && {
        printed_rules_text: record.printed_rules_text,
      }),
    };
  });
}

function coercePrintFinish(value: unknown, context: string): RawCardPrinting["finish"] {
  if (value === null || value === undefined) {
    return "standard";
  }

  return requireString(value, context) as RawCardPrinting["finish"];
}

function requireRawCardColor(value: unknown, context: string): RawCardColor {
  const stringValue = requireString(value, context);

  if (!RAW_COLOR_VALUES.has(stringValue as RawCardColor)) {
    throw new Error(`Unexpected raw card color for ${context}: ${stringValue}`);
  }

  return stringValue as RawCardColor;
}

function requireRawCardType(value: unknown, context: string): RawCardType {
  const stringValue = requireString(value, context);

  if (!RAW_TYPE_VALUES.has(stringValue as RawCardType)) {
    throw new Error(`Unexpected raw card type for ${context}: ${stringValue}`);
  }

  return stringValue as RawCardType;
}

function parseRawCardColor(value: string | null): RawCardColor | null {
  if (!value) {
    return null;
  }

  const canonicalValue = toCanonicalToken(value);

  return RAW_COLOR_VALUES.has(canonicalValue as RawCardColor)
    ? (canonicalValue as RawCardColor)
    : null;
}

function parseRawCardType(value: string | null): RawCardType | null {
  if (!value) {
    return null;
  }

  const canonicalValue = toCanonicalToken(value);

  return RAW_TYPE_VALUES.has(canonicalValue as RawCardType)
    ? (canonicalValue as RawCardType)
    : null;
}

function canonicalizeClassification(value: string): string {
  return CANONICAL_CLASSIFICATION_MAP.get(value.toUpperCase()) ?? value;
}

function requireRecord(value: unknown, context: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error(`Expected ${context} to be an object.`);
  }

  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function requireString(value: unknown, context: string): string {
  if (typeof value !== "string") {
    throw new Error(`Expected ${context} to be a string.`);
  }

  return value;
}

function requireNullableString(value: unknown, context: string): string | null {
  if (value === null) {
    return null;
  }

  return requireString(value, context);
}

function readOptionalNullableString(value: unknown, context: string): string | null {
  if (value === undefined) {
    return null;
  }

  return requireNullableString(value, context);
}

function requireNumber(value: unknown, context: string): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    throw new Error(`Expected ${context} to be a number.`);
  }

  return value;
}

function requireNullableNumber(value: unknown, context: string): number | null {
  if (value === null) {
    return null;
  }

  return requireNumber(value, context);
}

function requireBoolean(value: unknown, context: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`Expected ${context} to be a boolean.`);
  }

  return value;
}

function requireStringArray<TString extends string>(value: unknown, context: string): TString[] {
  if (!Array.isArray(value)) {
    throw new Error(`Expected ${context} to be an array.`);
  }

  return value.map((entry, index) => requireString(entry, `${context}[${index}]`)) as TString[];
}

function findFirstNodeByText(
  $: CheerioAPI,
  scope: NodeSelection,
  selector: string,
  predicate: (text: string) => boolean,
): NodeSelection {
  for (const element of scope.find(selector).toArray()) {
    if (predicate(normalizeText($(element).text()))) {
      return $(element);
    }
  }

  return $([]);
}

function readNodeText(node: NodeSelection): string | null {
  if (!node.length) {
    return null;
  }

  const text = normalizeText(node.text());
  return text ? text : null;
}

function readAttribute(node: NodeSelection, attributeName: string): string | null {
  if (!node.length) {
    return null;
  }

  const value = node.attr(attributeName)?.trim();
  return value ? value : null;
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function toCanonicalToken(value: string): string {
  const normalized = normalizeText(value).toLowerCase();

  if (!normalized) {
    return "";
  }

  return `${normalized.slice(0, 1).toUpperCase()}${normalized.slice(1)}`;
}

function parseOptionalNumber(value: string): number | null {
  if (!value || !/^-?\d+$/.test(value)) {
    return null;
  }

  return Number(value);
}

function pushUnique<TValue>(items: TValue[], value: TValue): void {
  if (!items.includes(value)) {
    items.push(value);
  }
}
