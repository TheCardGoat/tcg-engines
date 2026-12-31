/**
 * Normalizes raw TCGCSV products into the intermediate `SourceCardRecord`
 * shape the mapper consumes. TCGplayer packs card characteristics into the
 * `extendedData` name/value list; multi-value fields use `;` separators
 * (e.g. `CardType: "Clash;Token"`, `Color: "Black;Blue"`).
 */

import type { TcgcsvProduct } from "./tcgcsv.ts";

export interface SourceCardRecord {
  readonly productId: number;
  readonly groupId: number;
  readonly setName: string;
  readonly name: string;
  readonly imageUrl: string;
  readonly rarity: string | null;
  readonly number: string | null;
  readonly cardType: string | null;
  readonly subtypes: readonly string[];
  readonly colors: readonly string[];
  readonly resourceCost: string | null;
  readonly attack: string | null;
  readonly defense: string | null;
  readonly affiliation: string | null;
  readonly characterName: string | null;
  readonly locationName: string | null;
  readonly planetName: string | null;
  readonly description: string | null;
}

export interface SplitCollectorNumber {
  /** Canonical collector identity, e.g. `ac1-001` for both `AC1-001` and `AC1-001 IA`. */
  readonly key: string;
  /** Art-variant suffix (`IA`, …) or null when the printing is canonical. */
  readonly variant: string | null;
}

const collectorNumberPattern = /^([A-Za-z]+\d+)-(\d+)(?:\s+(\S+))?$/;

function splitMulti(raw: string): readonly string[] {
  return raw
    .split(";")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
}

/**
 * Splits a TCGplayer collector number into its canonical key and optional
 * art-variant suffix. Numbers outside the expected `<SET>-<NNN>[ <VARIANT>]`
 * shape fall back to a slugified whole-string key so nothing is dropped.
 */
export function splitCollectorNumber(raw: string | null): SplitCollectorNumber {
  const trimmed = raw === null ? "" : raw.trim();
  if (trimmed === "") return { key: "", variant: null };
  const match = collectorNumberPattern.exec(trimmed);
  if (match === null) {
    return { key: trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "-"), variant: null };
  }
  const setCode = match[1] ?? "";
  const index = match[2] ?? "";
  return { key: `${setCode}-${index}`.toLowerCase(), variant: match[3] ?? null };
}

/** Builds a fallback catalog id from a product name when no number exists. */
export function slugifyName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Art-treatment printings (e.g. "Clarity (Iconic Art)") reuse a canonical
 * collector number but are not distinct play cards.
 */
export function isArtVariantName(name: string): boolean {
  return /\(\s*Iconic Art\s*\)/i.test(name);
}

/**
 * Converts one product into a `SourceCardRecord`, or returns null for
 * non-card products (booster boxes, bundles) that carry no extended data.
 * Repeated extended-data keys keep their first occurrence.
 */
export function toSourceCardRecord(
  product: TcgcsvProduct,
  setName: string,
): SourceCardRecord | null {
  const entries = product.extendedData;
  if (entries.length === 0) return null;
  const fields = new Map<string, string>();
  for (const entry of entries) {
    if (!fields.has(entry.name)) fields.set(entry.name, entry.value);
  }
  const read = (name: string): string | null => fields.get(name) ?? null;
  const multi = (name: string): readonly string[] => {
    const raw = read(name);
    return raw === null ? [] : splitMulti(raw);
  };
  return {
    productId: product.productId,
    groupId: product.groupId,
    setName,
    name: product.name,
    imageUrl: product.imageUrl,
    rarity: read("Rarity"),
    number: read("Number"),
    cardType: read("CardType"),
    subtypes: multi("CardSubtype"),
    colors: multi("Color"),
    resourceCost: read("Resource Cost"),
    attack: read("Attack"),
    defense: read("Defense"),
    affiliation: read("Affiliation"),
    characterName: read("Character Name"),
    locationName: read("Location Name"),
    planetName: read("Planet Name"),
    description: read("Description"),
  };
}
