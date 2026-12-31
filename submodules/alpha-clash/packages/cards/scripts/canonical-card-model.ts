/**
 * Canonical card layout model: the deterministic mapping from a printed
 * record to its authored module path and export name.
 *
 * Directory follows the card type; the file name is a slug of the printed
 * English name. The mapping must stay bijective — every card gets exactly
 * one module and every module exactly one card — so slug and export-name
 * collisions are hard errors resolved through `slugOverrides`, never by
 * heuristic.
 */

import type { AcCardType } from "@tcg/alpha-clash-types";

export const DIRECTORY_BY_CARD_TYPE: Readonly<Record<AcCardType, string>> = {
  contender: "contenders",
  clash: "clash",
  clashground: "clashgrounds",
  accessory: "accessories",
  action: "actions",
};

export function isCardType(value: unknown): value is AcCardType {
  return typeof value === "string" && Object.hasOwn(DIRECTORY_BY_CARD_TYPE, value);
}

export function directoryFor(cardType: AcCardType): string {
  return DIRECTORY_BY_CARD_TYPE[cardType];
}

/** Slug for a printed English name: diacritic-folded, lowercase, alphanumerics dashed. */
export function slugifyName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Slugs for cards whose printed name slugifies onto an earlier card's name
 * (upstream case-only name variants that are genuinely different cards).
 * Keyed by card id; without an entry, colliding layouts fail the manifest.
 */
const slugOverrides: Readonly<Record<string, string>> = {
  "ac-ac6-180": "moxie-preparing-for-battle-ac6",
  "ac-vtd1-016-p-black": "i-am-demise-vtd1",
  "ac-vtd2-002-p-white": "grant-park-chicago-vtd2",
};

export function slugFor(record: { readonly id: string; readonly name: string }): string {
  const override = slugOverrides[record.id];
  if (override !== undefined) return override;
  return slugifyName(record.name);
}

/**
 * Export name for a slug: camelCase, prefixed with `card` when it would
 * otherwise start with a digit (illegal identifier).
 */
export function exportNameFor(slug: string): string {
  const camel = slug
    .split("-")
    .map((part) => (part === "" ? "" : part.charAt(0).toUpperCase() + part.slice(1)))
    .join("");
  const [first = ""] = camel;
  return first >= "0" && first <= "9" ? `card${camel}` : camel;
}

/** Authored module path relative to `packages/cards/src/cards`. */
export function modulePathFor(record: {
  readonly id: string;
  readonly name: string;
  readonly cardType: AcCardType;
}): string {
  return `${directoryFor(record.cardType)}/${slugFor(record)}.ts`;
}

/** Generated printed-record path relative to `packages/cards/src/generated`. */
export function identityPathFor(record: {
  readonly id: string;
  readonly name: string;
  readonly cardType: AcCardType;
}): string {
  return `card-identities/${directoryFor(record.cardType)}/${slugFor(record)}.generated.ts`;
}
