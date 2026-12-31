/**
 * Maps normalized TCGCSV source records into printed card records.
 *
 * Mapping is total and honest: every record resolves to either a typed
 * printed record (`AcPrintedCard`) or an unauthored record carrying the
 * printed data verbatim (`AcUnauthoredCard`). Nothing is dropped, coerced,
 * or force-cast. The mapper derives printed characteristics only — behavior
 * (abilities, effects, keywords) is never generated; it is hand-authored in
 * `packages/cards/src/cards` as executable specifications.
 */

import type {
  AcAccessorySubtype,
  AcActionSubtype,
  AcAffiliation,
  AcCardType,
  AcColor,
  AcCounterTag,
  AcPrintedCard,
  AcRarity,
  AcResourceCost,
  AcUnauthoredCard,
  ContenderHealthOverrides,
} from "@tcg/alpha-clash-types";
import { applyPrintedCost } from "./overrides/printed-costs.ts";
import { applyPrintedLabels } from "./overrides/printed-labels.ts";
import { splitCollectorNumber, type SourceCardRecord } from "./source.ts";

export type MapOutcome =
  | { readonly kind: "printed"; readonly card: AcPrintedCard }
  | { readonly kind: "unauthored"; readonly card: AcUnauthoredCard };

/**
 * First blocking gap that keeps a product unauthored. Reasons are tool-local
 * diagnostics for the import report; they are never emitted into artifacts —
 * the unauthored record itself carries the printed evidence.
 */
export type MapGap =
  | { readonly kind: "missing-card-type" }
  | { readonly kind: "unsupported-card-type"; readonly raw: string }
  | { readonly kind: "missing-colors" }
  | { readonly kind: "unsupported-colors"; readonly raw: string }
  | { readonly kind: "missing-affiliation" }
  | { readonly kind: "unsupported-affiliation"; readonly raw: string }
  | { readonly kind: "missing-subtype"; readonly cardType: string }
  | { readonly kind: "unsupported-subtype"; readonly raw: string }
  | { readonly kind: "missing-resource-cost"; readonly cardType: string }
  | { readonly kind: "invalid-resource-cost"; readonly raw: string }
  | { readonly kind: "missing-stats"; readonly cardType: string }
  | { readonly kind: "unknown-rarity"; readonly raw: string }
  | { readonly kind: "contender-missing-health" };

export type ParseResult<T> =
  | { readonly kind: "ok"; readonly value: T }
  | { readonly kind: "gap"; readonly reason: MapGap };

const cardTypeByName: Readonly<Record<string, AcCardType>> = {
  Contender: "contender",
  Clash: "clash",
  Clashground: "clashground",
  Accessory: "accessory",
  Action: "action",
};

const colorByName: Readonly<Record<string, AcColor>> = {
  White: "white",
  Blue: "blue",
  Black: "black",
  Red: "red",
  Green: "green",
};

/** Resource-cost pip letters (rule 115.6): `<pips><total>`, e.g. `B3`, `BB2`. */
const colorByLetter: Readonly<Record<string, AcColor>> = {
  W: "white",
  U: "blue",
  B: "black",
  R: "red",
  G: "green",
};

const affiliationByName: Readonly<Record<string, AcAffiliation>> = {
  Alpha: "alpha",
  "Alpha Hunter": "alpha-hunter",
  Rogue: "rogue",
  Discarded: "discarded",
  Harbinger: "harbinger",
  Progenitor: "progenitor",
  Dragon: "dragon",
};

const accessorySubtypeByName: Readonly<Record<string, AcAccessorySubtype>> = {
  Weapon: "weapon",
  Relic: "relic",
  Trap: "trap",
  "Contender Weapon": "contender-weapon",
};

const actionSubtypeByName: Readonly<Record<string, AcActionSubtype>> = {
  Basic: "basic",
  Quick: "quick",
  "Clash Buff": "clash-buff",
  Empowerment: "empowerment",
};

const rarityByName: Readonly<Record<string, AcRarity>> = {
  Common: "common",
  Uncommon: "uncommon",
  Rare: "rare",
  Epic: "epic",
  "Iconic Rare": "iconic-rare",
  "Alpha Rare": "alpha-rare",
  AxO: "axo",
  "Starter Rare": "starter-rare",
  Legendary: "legendary",
  Promo: "promo",
  // TCGCSV also publishes these short codes for the same physical printings.
  C: "common",
  UC: "uncommon",
  R: "rare",
  E: "epic",
  IR: "iconic-rare",
  AR: "alpha-rare",
  ST: "starter-rare",
  L: "legendary",
  P: "promo",
};

const counterTagByLabel: Readonly<Record<string, AcCounterTag>> = {
  Attack: "counter-attack",
  Play: "counter-play",
  Trap: "counter-trap",
};

const namedEntities: Readonly<Record<string, string>> = {
  amp: "&",
  quot: '"',
  apos: "'",
  nbsp: " ",
  lt: "<",
  gt: ">",
};

export function cleanRulesText(html: string | null): string {
  if (html === null) return "";
  return (
    decodeEntities(
      html
        .replace(/<br\s*\/?>\s*\n?/gi, "\n")
        .replace(/<\/(p|div|li)>\s*\n?/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/\r/g, ""),
    )
      // The source feed contains a corrupted generic-resource diamond.
      .replaceAll("‚óÜ", "◆")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (entity: string, code: string): string => {
    if (code.startsWith("#x") || code.startsWith("#X")) {
      const codePoint = Number.parseInt(code.slice(2), 16);
      return Number.isNaN(codePoint) ? entity : String.fromCodePoint(codePoint);
    }
    if (code.startsWith("#")) {
      const codePoint = Number.parseInt(code.slice(1), 10);
      return Number.isNaN(codePoint) ? entity : String.fromCodePoint(codePoint);
    }
    return namedEntities[code] ?? entity;
  });
}

export function parseCardType(raw: string | null): ParseResult<AcCardType> {
  if (raw === null || raw.trim() === "")
    return { kind: "gap", reason: { kind: "missing-card-type" } };
  const primary = parseCardTypeSegments(raw);
  return primary;
}

function parseCardTypeSegments(raw: string): ParseResult<AcCardType> {
  const segments = raw
    .split(";")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
  if (segments.length === 0) return { kind: "gap", reason: { kind: "missing-card-type" } };
  let primary: AcCardType | undefined;
  for (const segment of segments) {
    const cardType = cardTypeByName[segment];
    if (cardType === undefined) {
      return { kind: "gap", reason: { kind: "unsupported-card-type", raw } };
    }
    primary ??= cardType;
  }
  if (primary === undefined) return { kind: "gap", reason: { kind: "missing-card-type" } };
  return { kind: "ok", value: primary };
}

export function parseColors(segments: readonly string[]): ParseResult<readonly AcColor[]> {
  if (segments.length === 1 && segments[0] === "Colorless") return { kind: "ok", value: [] };
  if (segments.length === 0) return { kind: "gap", reason: { kind: "missing-colors" } };
  const colors: AcColor[] = [];
  for (const segment of segments) {
    const color = colorByName[segment];
    if (color === undefined) {
      // Unknown color vocabulary (e.g. "Colorless"); multi-color printings
      // are representable via the colors array and keep mapping normally.
      return { kind: "gap", reason: { kind: "unsupported-colors", raw: segments.join(";") } };
    }
    if (!colors.includes(color)) colors.push(color);
  }
  return { kind: "ok", value: colors };
}

export function parseAffiliations(raw: string | null): ParseResult<readonly AcAffiliation[]> {
  // Only curated, visually verified absence uses None. Missing supplier data
  // remains a gap so ingestion cannot invent an affiliation.
  if (raw === "None") return { kind: "ok", value: [] };
  if (raw === null || raw.trim() === "")
    return { kind: "gap", reason: { kind: "missing-affiliation" } };
  const segments = raw
    .split(";")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
  if (segments.length === 0) return { kind: "gap", reason: { kind: "missing-affiliation" } };
  const symbols = new Set<AcAffiliation>();
  for (const segment of segments) {
    const affiliation = affiliationByName[segment];
    if (affiliation === undefined) {
      return { kind: "gap", reason: { kind: "unsupported-affiliation", raw } };
    }
    symbols.add(affiliation);
  }
  return { kind: "ok", value: [...symbols] };
}

function affiliationFields(symbols: readonly AcAffiliation[]) {
  const [affiliation, ...additionalAffiliations] = symbols;
  return { affiliation, ...(additionalAffiliations.length ? { additionalAffiliations } : {}) };
}

export type SubtypeResolution =
  | {
      readonly kind: "ok";
      readonly accessory?: AcAccessorySubtype;
      readonly action?: AcActionSubtype;
    }
  | { readonly kind: "gap"; readonly reason: MapGap };

export function resolveSubtype(
  cardType: AcCardType,
  subtypes: readonly string[],
): SubtypeResolution {
  if (cardType === "accessory") {
    if (subtypes.length === 0)
      return { kind: "gap", reason: { kind: "missing-subtype", cardType } };
    const subtype = accessorySubtypeByName[subtypes[0] ?? ""];
    if (subtype === undefined) {
      return { kind: "gap", reason: { kind: "unsupported-subtype", raw: subtypes.join(";") } };
    }
    return { kind: "ok", accessory: subtype };
  }
  if (cardType === "action") {
    if (subtypes.length === 0)
      return { kind: "gap", reason: { kind: "missing-subtype", cardType } };
    const subtype = actionSubtypeByName[subtypes[0] ?? ""];
    if (subtype === undefined) {
      return { kind: "gap", reason: { kind: "unsupported-subtype", raw: subtypes.join(";") } };
    }
    return { kind: "ok", action: subtype };
  }
  return { kind: "ok" };
}

export function parseRarity(raw: string | null): ParseResult<AcRarity | null> {
  if (raw === null || raw.trim() === "") return { kind: "ok", value: null };
  const rarity = rarityByName[raw.trim()];
  if (rarity === undefined)
    return { kind: "gap", reason: { kind: "unknown-rarity", raw: raw.trim() } };
  return { kind: "ok", value: rarity };
}

export function parseResourceCost(raw: string | null): ParseResult<AcResourceCost | null> {
  const trimmed = raw === null ? "" : raw.trim();
  if (trimmed === "") return { kind: "ok", value: null };
  const match = /^([A-Za-z]*)(\d+|[xX])$/.exec(trimmed);
  if (match === null)
    return { kind: "gap", reason: { kind: "invalid-resource-cost", raw: trimmed } };
  const letters = match[1] ?? "";
  const digits = match[2] ?? "";
  const variable = digits.toUpperCase() === "X";
  const pips: Partial<Record<AcColor, number>> = {};
  for (const letter of letters) {
    const color = colorByLetter[letter];
    if (color === undefined)
      return { kind: "gap", reason: { kind: "invalid-resource-cost", raw: trimmed } };
    pips[color] = (pips[color] ?? 0) + 1;
  }
  const total = variable ? 0 : Number.parseInt(digits, 10);
  const hasPips = Object.keys(pips).length > 0;
  return { kind: "ok", value: { total, ...(hasPips && { pips }), ...(variable && { x: true }) } };
}

function parseStat(raw: string | null): number | null {
  if (raw === null) return null;
  const value = Number.parseInt(raw.trim(), 10);
  return Number.isInteger(value) ? value : null;
}

export function detectCounterTags(text: string): readonly AcCounterTag[] {
  const tags: AcCounterTag[] = [];
  for (const [label, tag] of Object.entries(counterTagByLabel)) {
    if (tags.includes(tag)) continue;
    // A reference to another ability's timing does not turn its source
    // into a Counter. Dual headers name two legal response windows.
    const headers = text.replace(/could activate a Counter/gi, "");
    if (
      new RegExp(`Counter\\s*-\\s*(?:(?:Attack|Play|Trap)\\s*/\\s*)*${label}\\b`, "i").test(headers)
    )
      tags.push(tag);
  }
  return tags;
}

// AC6+ names the host before the colon. Only consume the first price.
// Alternate pips follow a slash. Author non-resource payments and reductions separately.
const attachCostPattern =
  /^\s*attach(?:\s+(?:\([^\r\n:]+\)|\[[^\r\n:]+\]))?\s*:\s*([WUBRG]+)(?:\s*\/\s*([WUBRG]+))?(?=\s|$|,|[.])/im;

/** Parses "Attach: B" lines into a color pip cost (rule 305.5, 310.5). */
export function parseAttachCost(text: string): Partial<Record<AcColor, number>> | null {
  const match = attachCostPattern.exec(text);
  if (match === null) return null;
  const letters = (match[1] ?? "").trim();
  if (!/^[A-Za-z]+$/.test(letters)) return null;
  const pips: Partial<Record<AcColor, number>> = {};
  for (const letter of letters) {
    const color = colorByLetter[letter];
    if (color === undefined) return null;
    pips[color] = (pips[color] ?? 0) + 1;
  }
  return Object.keys(pips).length > 0 ? pips : null;
}

interface CardBaseFields {
  readonly id: string;
  readonly name: string;
  readonly colors: readonly AcColor[];
  readonly rarity: AcRarity | null;
  readonly planet: string | null;
  readonly text: string;
}

function printedBase(base: CardBaseFields): {
  id: string;
  name: string;
  colors: readonly AcColor[];
  rarity?: AcRarity;
  planet?: string;
  text?: string;
} {
  return {
    id: base.id,
    name: base.name,
    colors: base.colors,
    rarity: base.rarity ?? undefined,
    planet: base.planet ?? undefined,
    text: base.text === "" ? undefined : base.text,
  };
}

function mapClash(record: SourceCardRecord, base: CardBaseFields): MapOutcome {
  const affiliation = parseAffiliations(record.affiliation);
  if (affiliation.kind === "gap") return unauthored(record, base.id);
  const cost = parseResourceCost(record.resourceCost);
  if (cost.kind === "gap") return unauthored(record, base.id);
  if (cost.value === null) {
    return unauthored(record, base.id);
  }
  const starred = record.attack === "*" && record.defense === "*";
  const attack = starred ? 0 : parseStat(record.attack);
  const defense = starred ? 0 : parseStat(record.defense);
  if (attack === null || defense === null) {
    return unauthored(record, base.id);
  }
  const counterTags = detectCounterTags(base.text);
  const card: AcPrintedCard = {
    cardType: "clash",
    ...printedBase(base),
    ...affiliationFields(affiliation.value),
    cost: cost.value,
    attack,
    defense,
    ...(starred && { printedStats: { attack: "*", defense: "*" } }),
    characterName: record.characterName ?? undefined,
    counterTags: counterTags.length > 0 ? counterTags : undefined,
  };
  return { kind: "printed", card };
}

function mapContender(
  record: SourceCardRecord,
  base: CardBaseFields,
  overrides: ContenderHealthOverrides,
  healthByName: Readonly<Record<string, number>>,
): MapOutcome {
  const affiliation = parseAffiliations(record.affiliation);
  if (affiliation.kind === "gap") return unauthored(record, base.id);
  const attack = parseStat(record.attack);
  const defense = parseStat(record.defense);
  if (attack === null || defense === null) {
    return unauthored(record, base.id);
  }
  const numberKey = splitCollectorNumber(record.number).key;
  const overrideKey = numberKey === "" ? null : numberKey;
  const health =
    (overrideKey === null ? undefined : overrides[overrideKey]) ?? healthByName[record.name];
  if (health === undefined) {
    return unauthored(record, base.id);
  }
  // 107.4b and 301.3. Earlier exports flatten adjacent paragraphs.
  // Match a leading number or a sentence boundary, never e.g. "Magnitude 10:".
  const thresholds = Array.from(base.text.matchAll(/(?:^|[.!?”")]\s+|\n\s*)(\d+)\s*:/gu), (match) =>
    Number(match[1]),
  );
  const finalHealthThreshold = thresholds.length ? Math.min(...thresholds) : undefined;
  const card: AcPrintedCard = {
    cardType: "contender",
    ...printedBase(base),
    characterName: record.characterName ?? undefined,
    ...affiliationFields(affiliation.value),
    health,
    ...(finalHealthThreshold === undefined ? {} : { finalHealthThreshold }),
    attack,
    defense,
  };
  return { kind: "printed", card };
}

function mapClashground(record: SourceCardRecord, base: CardBaseFields): MapOutcome {
  const cost = parseResourceCost(record.resourceCost);
  if (cost.kind === "gap") return unauthored(record, base.id);
  if (cost.value === null) {
    return unauthored(record, base.id);
  }
  const card: AcPrintedCard = {
    cardType: "clashground",
    ...printedBase(base),
    cost: cost.value,
    locationName: record.locationName ?? undefined,
  };
  return { kind: "printed", card };
}

function mapAccessory(record: SourceCardRecord, base: CardBaseFields): MapOutcome {
  const subtype = resolveSubtype("accessory", record.subtypes);
  if (subtype.kind === "gap") return unauthored(record, base.id);
  if (subtype.accessory === undefined) {
    return unauthored(record, base.id);
  }
  const cost = parseResourceCost(record.resourceCost);
  if (cost.kind === "gap") return unauthored(record, base.id);

  if (subtype.accessory === "trap") {
    // Rule 304 - printed Trap characteristics only; the resolution effects
    // are authored when the card is hand-authored.
    const card: AcPrintedCard = {
      cardType: "accessory",
      subtype: "trap",
      ...printedBase(base),
      cost: cost.value ?? { total: 0 },
      counterTags: detectCounterTags(base.text),
    };
    return { kind: "printed", card };
  }

  const attachCost = parseAttachCost(base.text);
  const secondPrice = attachCostPattern.exec(base.text)?.[2];
  const alternateAttachCost = secondPrice ? parseAttachCost("Attach: " + secondPrice) : null;
  switch (subtype.accessory) {
    case "weapon": {
      const card: AcPrintedCard = {
        cardType: "accessory",
        subtype: "weapon",
        ...printedBase(base),
        cost: cost.value ?? { total: 0 },
        attachCost: attachCost ?? {},
        ...(alternateAttachCost ? { alternateAttachCost } : {}),
      };
      return { kind: "printed", card };
    }
    case "contender-weapon": {
      const card: AcPrintedCard = {
        cardType: "accessory",
        subtype: "contender-weapon",
        ...printedBase(base),
        cost: cost.value ?? { total: 0 },
        attachCost: attachCost ?? {},
        ...(alternateAttachCost ? { alternateAttachCost } : {}),
      };
      return { kind: "printed", card };
    }
    case "relic": {
      const card: AcPrintedCard = {
        cardType: "accessory",
        subtype: "relic",
        ...printedBase(base),
        cost: cost.value ?? { total: 0 },
      };
      return { kind: "printed", card };
    }
    default: {
      const unreachable: never = subtype.accessory;
      throw new Error(`Unhandled accessory subtype: ${String(unreachable)}`);
    }
  }
}

function mapAction(record: SourceCardRecord, base: CardBaseFields): MapOutcome {
  const subtype = resolveSubtype("action", record.subtypes);
  if (subtype.kind === "gap") return unauthored(record, base.id);
  const cost = parseResourceCost(record.resourceCost);
  if (cost.kind === "gap") return unauthored(record, base.id);
  if (cost.value === null) {
    return unauthored(record, base.id);
  }
  const counterTags = detectCounterTags(base.text);
  const card: AcPrintedCard = {
    cardType: "action",
    ...printedBase(base),
    subtype: subtype.action ?? "basic",
    cost: cost.value,
    counterTags: counterTags.length > 0 ? counterTags : undefined,
  };
  return { kind: "printed", card };
}

/**
 * Builds the unauthored record for a product the typed printed model cannot
 * represent yet, keeping its printed data verbatim as authoring evidence.
 */
export function unauthored(
  record: SourceCardRecord,
  cardId: string,
): Extract<MapOutcome, { kind: "unauthored" }> {
  const rarity = parseRarity(record.rarity);
  const key = splitCollectorNumber(record.number).key;
  return {
    kind: "unauthored",
    card: {
      id: key === "" ? null : `ac-${key}`,
      name: record.name,
      printedCardType: record.cardType ?? "",
      text: cleanRulesText(record.description),
      printings: [
        {
          id: cardId,
          groupId: record.groupId,
          setName: record.setName,
          collectorNumber: record.number ?? "",
          rarity: rarity.kind === "ok" ? rarity.value : null,
          productId: record.productId,
        },
      ],
    },
  };
}

/**
 * Maps one source record to a printed record or an unauthored record.
 * `cardId` must be the canonical catalog id (stable collector-number key)
 * assigned by the CLI.
 */
export function mapSourceCard(
  input: SourceCardRecord,
  cardId: string,
  overrides: ContenderHealthOverrides,
  healthByName: Readonly<Record<string, number>> = {},
): MapOutcome {
  const record = applyPrintedCost(applyPrintedLabels(input, cardId), cardId);
  const cardType = parseCardType(record.cardType);
  if (cardType.kind === "gap") return unauthored(record, cardId);
  const rarity = parseRarity(record.rarity);
  if (rarity.kind === "gap") return unauthored(record, cardId);
  const colors = parseColors(record.colors);
  if (colors.kind === "gap") return unauthored(record, cardId);

  const base: CardBaseFields = {
    id: cardId,
    name: record.name,
    colors: colors.value,
    rarity: rarity.value,
    planet: record.planetName,
    text: cleanRulesText(record.description),
  };

  switch (cardType.value) {
    case "clash":
      return mapClash(record, base);
    case "contender":
      return mapContender(record, base, overrides, healthByName);
    case "clashground":
      return mapClashground(record, base);
    case "accessory":
      return mapAccessory(record, base);
    case "action":
      return mapAction(record, base);
    default: {
      const exhaustive: never = cardType.value;
      return exhaustive;
    }
  }
}
