import { applyPrintedErrata } from "./overrides/printed-errata.ts";
import type { AcPrintedCard } from "@tcg/alpha-clash-types";
import { printedGems } from "./printed-gems.ts";
import { checkedCharacteristics } from "./gallery-corrections.ts";
import { parseAttachCost, mapSourceCard } from "./mapper.ts";
import type { SourceCardRecord } from "./source.ts";

/** A rarity in parentheses belongs to the feed, not to the collector number.
 * "IA" and other genuine variant suffixes are intentionally left alone. */
export function rarityCollectorNumber(raw: string | null): string | undefined {
  return raw?.trim().match(/^([A-Z]+\d+-\d+)\s+\((?:C|UC|R|E|IR|AR|L|ST|P)\)$/)?.[1];
}

const attributes = [
  "number",
  "name",
  "type",
  "skill",
  "color",
  "affiliation",
  "roles",
  "attack",
  "defense",
  "health",
  "img_link",
];
const fields = [
  "id",
  "status",
  "variant_of",
  "img_link",
  "card_series",
  "card_rarity",
  "card_subtype",
  "card_planet",
  "card_cost",
  "card_specific_cost",
  ...attributes.filter((key) => key !== "img_link").map((key) => "card_" + key),
  ...attributes.map((key) => "card_back_" + key),
];
export const galleryUrl =
  "https://api.deckplanet.net/items/alpha_clash_cards?limit=-1&fields=" + fields.join(",");
const faceBase = "https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function face(row: Record<string, unknown>, reverse: boolean) {
  const prefix = reverse ? "card_back_" : "card_";
  function prop(field: string): string | null {
    const value = row[field];
    if (value === null) return null;
    if (typeof value !== "string")
      throw new Error("Missing or invalid gallery field " + field + " for " + row.id);
    return value;
  }
  const collector = prop(prefix + "number");
  const name = prop(prefix + "name");
  const image = prop(reverse ? "card_back_img_link" : "img_link");
  const affiliation = row[prefix + "affiliation"];
  const roles = row[prefix + "roles"];
  if (
    roles !== null &&
    (!Array.isArray(roles) ||
      !roles.every(
        (role) => typeof role === "string" && ["Destroyer", "Sentinel", "Savior"].includes(role),
      ))
  )
    throw new Error("Missing or unknown Contender role for " + row.id);

  if (
    typeof row.id !== "number" ||
    !name ||
    !collector ||
    !image ||
    !/^[\w-]+$/.test(image) ||
    !/^[\w-]+$/.test(collector) ||
    !(
      affiliation === null ||
      (Array.isArray(affiliation) && affiliation.every((a) => typeof a === "string"))
    )
  ) {
    throw new Error("Invalid gallery face " + row.id);
  }
  return {
    galleryId: row.id,
    ...(roles?.length ? { roles: roles.map((role: string) => role.toLowerCase()) } : {}),
    collector,
    name,
    set: prop("card_series"),
    sourceUrl: faceBase + image + ".webp",
    ...(reverse ? { front: prop("card_number") } : {}),
    type: prop(prefix + "type"),
    subtype: prop("card_subtype"),
    color: prop(prefix + "color"),
    affiliation: affiliation?.join(";") ?? "None",
    planet: prop("card_planet"),
    attack: prop(prefix + "attack"),
    defense: prop(prefix + "defense"),
    health: prop(prefix + "health"),
    cost: prop("card_cost"),
    pips: prop("card_specific_cost"),
    rarity: prop("card_rarity"),
    text: prop(prefix + "skill"),
  };
}
export type Face = ReturnType<typeof face>;

export function galleryFaces(
  raw: unknown,
  prefixes: ReadonlySet<string>,
  selected: ReadonlySet<string> = new Set(),
): Face[] {
  if (!isRecord(raw) || !Array.isArray(raw.data)) throw new Error("Invalid gallery response");
  const result = new Map<string, Face>();
  for (const row of raw.data) {
    if (!isRecord(row)) throw new Error("Invalid gallery row");
    if (row.status !== "published" || typeof row.card_number !== "string") continue;
    if (
      !prefixes.has(row.card_number.split("-")[0]) &&
      !selected.has(row.card_number) &&
      !(typeof row.card_back_number === "string" && selected.has(row.card_back_number))
    )
      continue;
    for (const reverse of row.card_back_number ? [false, true] : [false]) {
      const data = face(row, reverse);
      // The publisher uses AC7-202 twice. Only a linked inverse printing
      // with the exact base identifier may use its separate face key.
      const inverse =
        !reverse &&
        typeof row.variant_of === "number" &&
        row.img_link === data.collector + "_inverse";
      if (
        inverse &&
        !raw.data.some(
          (r) =>
            isRecord(r) &&
            r.status === "published" &&
            r.id === row.variant_of &&
            r.card_number === data.collector &&
            r.card_name === data.name &&
            r.img_link === data.collector,
        )
      )
        throw new Error("Unlinked inverse " + data.collector);
      const printed = inverse
        ? { ...data, collector: data.collector + "_inverse", printedNumber: data.collector }
        : data;
      if (result.has(printed.collector))
        throw new Error("Duplicate gallery number " + printed.collector);
      result.set(printed.collector, printed);
    }
  }
  if (!result.size) throw new Error("No matching faces in the publisher-linked gallery");
  return [...result.values()].sort((a, b) => a.collector.localeCompare(b.collector));
}

export async function fetchGallery(): Promise<unknown> {
  const response = await fetch(galleryUrl, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error("DeckPlanet gallery HTTP " + response.status);
  return response.json();
}

// Read on the specified printings. Both gallery cost fields were null.
// Never silently apply the override to a changed row or different printing.
function checkedPrice(item: Face) {
  const checks = [
    {
      collector: "AC8-096",
      galleryId: 2062,
      name: "Force of Resolve",
      subtype: "Relic",
      color: "White",
      cost: "3",
      pips: "WW",
    },
    {
      collector: "AC8-199",
      galleryId: 2177,
      name: "Celestial Wrath",
      subtype: "Trap",
      color: "Red",
      cost: "1",
      pips: "R",
    },
  ];
  const check = checks.find((c) => c.collector === item.collector);
  if (!check) return item;
  if (
    item.galleryId !== check.galleryId ||
    item.name !== check.name ||
    item.type !== "Accessory" ||
    item.subtype !== check.subtype ||
    item.color !== check.color ||
    item.sourceUrl !== faceBase + check.collector + ".webp" ||
    ((item.cost !== null || item.pips !== null) &&
      (item.cost !== check.cost || item.pips !== check.pips))
  ) {
    throw new Error("Review printed cost for " + item.collector);
  }
  return { ...item, cost: check.cost, pips: check.pips };
}

// 380.80f–g and 410. These are game pieces, never deck cards or a
// fabricated marketplace product. Preserve separate Portal faces.
function referencePiece(item: Face) {
  if (item.type !== "Token") return;
  if (!item.collector.startsWith("AC8-")) {
    // Lowercase IDs are stable references for non-deck pieces, regardless of set.
    const reference = new Map([
      ["War Minion", "war-minion"],
      ["The Portal", "portal"],
      ["Portal", "portal"],
      ["Nova", "nova"],
      ["Badge", "badge"],
      ["The Eternal Dragon", "the-eternal-dragon"],
      ["Synthorian", "synthorian"],
      ["Streak", "streak"],
      ["Nanoshield", "nanoshield"],
    ]).get(item.name);
    if (!reference) throw new Error("Review token reference for " + item.collector);
    return reference;
  }
  if (
    item.collector === "AC8-T01" &&
    item.name === "Illicit Goods" &&
    item.color === "Colorless" &&
    item.cost === "2"
  )
    return "illicit-goods";
  if (
    item.collector === "AC8-T02" &&
    item.name === "Synthorian" &&
    item.color === "Green" &&
    item.attack === "0" &&
    item.defense === "1"
  )
    return "synthorian";
  if ((item.collector === "AC8-T03a" || item.collector === "AC8-T03b") && item.name === "Portal")
    return "portal";
  throw new Error("Review token reference for " + item.collector);
}

/** Prefer printed gallery characteristics over inconsistent marketplace data
 * (e.g. AC8-079 and AC8-086 have swapped names in TCGCSV). */
function mapFace(item: Face, product: SourceCardRecord): AcPrintedCard | undefined {
  if (!item.color || !item.type || !item.rarity) return;
  if (item.type !== "Contender" && item.cost === null) return;
  const health = item.health && /^\d+$/.test(item.health) ? Number(item.health) : undefined;
  const record: SourceCardRecord = {
    ...product,
    name: item.name,
    number: item.collector,
    rarity: item.rarity,
    cardType: item.type,
    subtypes: item.subtype ? [item.subtype] : [],
    colors: item.color.split("/"),
    affiliation: item.affiliation,
    resourceCost: item.cost === null ? null : (item.pips ?? "") + item.cost,
    attack: item.attack,
    defense: item.defense,
    planetName: item.planet,
    description: item.text,
    characterName:
      product.characterName && item.name.startsWith(product.characterName)
        ? product.characterName
        : null,
    locationName: product.name === item.name ? product.locationName : null,
  };
  const id = "ac-" + item.collector.toLowerCase();
  const outcome = mapSourceCard(
    applyPrintedErrata(record),
    id,
    health === undefined ? {} : { [item.collector.toLowerCase()]: health },
  );
  if (outcome.kind !== "printed") return;
  const card = { ...outcome.card, sourceUrl: item.sourceUrl };
  if (
    "cost" in card &&
    !card.cost.x &&
    Object.values(card.cost.pips ?? {}).reduce((sum, n) => sum + n, 0) > card.cost.total
  )
    throw new Error("Specific costs exceed the total on " + item.collector);
  if (card.cardType !== "accessory" || !["weapon", "contender-weapon"].includes(card.subtype))
    return card;
  const line = item.text?.match(
    /^Attach(?:\s*\([^)]*\))?\s*:\s*([BUGRW]+)(?:\s*\/\s*([BUGRW]+))?(?=\s|$)/im,
  );
  if (!line) {
    if (/^Attach(?:\s*\([^)]*\))?\s*:/im.test(item.text ?? ""))
      throw new Error("Unresolved attachment cost on " + item.collector);
    return card;
  }
  const main = parseAttachCost("Attach: " + line[1]);
  const alt = line[2] ? parseAttachCost("Attach: " + line[2]) : null;
  if (!main || (line[2] && !alt)) throw new Error("Invalid attachment cost on " + item.collector);
  if (card.subtype === "weapon" || card.subtype === "contender-weapon")
    return { ...card, attachCost: main, ...(alt && { alternateAttachCost: alt }) };
  return card;
}

function legacyName(name: string) {
  return name
    .replace(/\s+\((?:Alternate Art|Monochrome|Alpha Rare|Iconic Rare)\)$/i, "")
    .replaceAll("’", "'")
    .toLowerCase();
}

function selectProduct(related: readonly SourceCardRecord[], name: string) {
  const matches = related.filter((p) => p.name === name);
  if (matches.length === 1) return matches[0];
  return related.length === 1 ? related[0] : undefined;
}

// Printed numbers, database numbers and product labels are separate evidence.
// AC5 gallery key T04 actually shows T03b, T05 shows T04. AC7 uses a
// letter O on the second key. Do not lose either face or reuse a front.
const heldNumbers = new Map([
  [623839, ["AC5-T03a // AC5-T03b", "The Portal", "AC5-T04"]],
  [623840, ["AC5-T04", "War Minion", "AC5-T05"]],
  [655466, ["AC6-T03a // AC6-T03b", "The Portal", "AC6-T03a", "AC6-T03b"]],
  [678019, ["AC7-T03", "Portal", "AC7-T03a", "AC7-TO3b"]],
]);
const labels = new Map([
  // v8 Appendix B corrects the name on ST5-003. Appendix C lists ST4-002.
  [623846, ["ST5-003", "The Avenging Guy", "Avenging Guy, Trying to Help"]],
  [587170, ["ST4-002", "Pestilence, Afflicition Giver", "Pestilence, Affliction Giver"]],
  // The two monochrome listings have transposed names. Verify the gallery
  // number and the corrected face, retain the supplier's name in products.
  [542019, ["DB1-P07", "Mean-Streak, Ready to Brawl (Monochrome)", "Haven, Biding Time"]],
  [542020, ["DB1-P08", "Haven, Biding Time (Monochrome)", "Mean-Streak, Ready to Brawl"]],
]);
function sameLabel(p: SourceCardRecord, face: Face) {
  if (legacyName(p.name) === legacyName(face.name)) return true;
  const pair = labels.get(p.productId);
  return pair && pair[0] === face.collector && pair[1] === p.name && pair[2] === face.name;
}

/** Keep cards and source conflicts staged until the correct art is available.
 * A gallery number is evidence of a face, never an invented product id. */
export function buildReview(
  gallery: unknown,
  products: readonly SourceCardRecord[],
  published: readonly AcPrintedCard[],
  held: readonly SourceCardRecord[] = [],
  treatments: readonly SourceCardRecord[] = [],
) {
  const byCollector = new Map<string, SourceCardRecord[]>();
  const prefixes = new Set<string>();
  for (const product of products) {
    const collector = rarityCollectorNumber(product.number) ?? product.number;
    if (!collector) continue;
    prefixes.add(collector.split("-")[0]);
    byCollector.set(collector, [...(byCollector.get(collector) ?? []), product]);
  }
  const additional = new Set<string>();
  for (const product of held) {
    const pair = heldNumbers.get(product.productId);
    if (pair) {
      const [number, name, key, ...reverse] = pair;
      if (product.number !== number || name !== product.name)
        throw new Error("Review product " + product.productId);
      byCollector.set(key, [...(byCollector.get(key) ?? []), product]);
      reverse.forEach((c) => additional.add(c));
      continue;
    }
    const collector = product.number?.replace(/\s+\((?:C|UC|R|P)\)(?: Black| White)?$/, "");
    if (!collector) throw new Error("Missing held collector number for " + product.productId);
    byCollector.set(collector, [...(byCollector.get(collector) ?? []), product]);
  }
  // Keep the new set's identity ahead of a recovered older source with
  // incomplete text. In particular AC7-057 has "?" for the gem on AC8-048.
  const faces = galleryFaces(gallery, prefixes, new Set([...byCollector.keys(), ...additional]));
  for (const key of additional)
    if (
      !faces.some(
        (f) => f.collector === key && f.type === "Token" && legacyName(f.name).endsWith("portal"),
      )
    )
      throw new Error("Missing reverse Portal " + key);
  const priority = (face: Face) => (prefixes.has(face.collector.split("-")[0]) ? 0 : 1);
  faces.sort((a, b) => priority(a) - priority(b) || a.collector.localeCompare(b.collector));
  const known = new Map(published.map((card) => [card.name, card.id]));
  const cards: AcPrintedCard[] = [];
  const sources = faces.map((input) => {
    const item = printedGems(checkedCharacteristics(checkedPrice(input)));
    const related = byCollector.get(item.collector) ?? [];
    const product = selectProduct(related, item.name);
    byCollector.delete(item.collector);
    const evidence = {
      galleryId: item.galleryId,
      ...(item.roles ? { roles: item.roles } : {}),
      collector: item.collector,
      name: item.name,
      set: item.set,
      sourceUrl: item.sourceUrl,
      ...(item.front ? { front: item.front } : {}),
      products: [...related, ...treatments.filter((p) => p.number === item.collector)].map((p) => ({
        productId: p.productId,
        name: p.name,
      })),
    };
    if (
      related.length &&
      !prefixes.has(item.collector.split("-")[0]) &&
      !related.some((p) => sameLabel(p, item))
    ) {
      return { ...item, products: evidence.products, issue: "name-conflict" };
    }
    const piece = referencePiece(item);
    if (piece) return { ...item, products: evidence.products, reference: piece };
    const canonical = known.get(item.name);
    if (canonical) return { ...evidence, cardId: canonical };
    const card = product && item.type !== "Token" && mapFace(item, product);
    if (!card)
      return {
        ...item,
        products: evidence.products,
        issue: !product ? "product-match" : "printed-model",
      };
    cards.push(card);
    known.set(item.name, card.id);
    return { ...evidence, cardId: card.id };
  });
  const nameKey = (name: string) => legacyName(name.replace(/\s+\(Collectors Vault Promo\)$/i, ""));
  const unmatched = [...byCollector.values()]
    .flat()
    .sort((a, b) => a.productId - b.productId)
    .map((product) => {
      // Boss and challenge decks have different rules and unrelated cards
      // sharing names with the constructed pool, e.g. VT-068 Guardian Angel.
      if (product.number?.startsWith("VT-")) return { ...product, format: "vault-trials" };
      if (product.cardType === "Token" && product.name === "Portal")
        return { ...product, reference: "portal" };
      if (product.cardType === "Token" && product.name === "Resource Token")
        return { ...product, reference: "resource" };

      // CVP-004 says "Clash Buff | Support". The current database does
      // not list it. It has different targeting and timing from AC1-039.
      if (
        product.productId === 620116 &&
        product.number === "CVP-004" &&
        product.name === "Magnate, Power Overflowing (Collectors Vault Promo)" &&
        !product.cardType
      )
        return { ...product, issue: "legacy-support" };
      const candidates = [...known].filter(([name]) => nameKey(name) === nameKey(product.name));
      return candidates.length === 1 ? { ...product, cardId: candidates[0][1] } : product;
    });
  return { galleryUrl, cards, sources, unmatched };
}
export type ReviewCatalog = ReturnType<typeof buildReview>;
