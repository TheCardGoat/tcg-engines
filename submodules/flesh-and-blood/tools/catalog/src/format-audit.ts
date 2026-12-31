import { readFile, mkdir, writeFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { join } from "node:path";
import { cardVaultBase as base, SourceUnavailable, type VaultRequest } from "./card-vault.ts";
import { z } from "zod";

import { hydrateFormatLegality } from "../../../packages/types/src/catalog-defaults.ts";
import {
  isFleshAndBloodFormatPlayable,
  type FleshAndBloodLegality,
} from "../../../packages/types/src/catalog-types.ts";

const formats = ["blitz", "cc", "commoner", "ll", "silverAge"] as const;
type Format = (typeof formats)[number];
const labels = {
  blitz: "Blitz",
  cc: "Classic Constructed",
  commoner: "Commoner",
  ll: "Living Legend",
  silverAge: "Silver Age",
} satisfies Record<keyof FleshAndBloodLegality, string>;
const localFlags = z
  .strictObject({
    legal: z.boolean(),
    banned: z.boolean(),
    suspended: z.boolean(),
    livingLegend: z.boolean(),
    restricted: z.boolean(),
  })
  .partial();
const title = z.string().min(1);
const pitch = z.enum(["", "1", "2", "3", "4"]);
const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/);
const card = z.object({
  canonicalId: title,
  slug,
  name: title,
  pitch: pitch.default(""),
  legalities: z.partialRecord(z.enum(formats), localFlags).optional(),
});
const catalog = z.object({
  schemaVersion: z.literal(1),
  game: z.literal("flesh-and-blood"),
  cards: z.array(card).min(1),
});
const physical = z.object({
  schemaVersion: z.literal(1),
  game: z.literal("flesh-and-blood"),
  catalogSha256: title,
  printingsByCanonicalId: z.record(
    title,
    z.array(z.object({ collectorNumber: title, rarity: title })),
  ),
});
type Card = z.infer<typeof card> & { collectors?: string[] };
const local = (c: Card, key: Format) => hydrateFormatLegality(c.legalities?.[key]);

function unpack(data: unknown) {
  const { cards } = catalog.parse(data);
  if (
    new Set(cards.map((c) => c.canonicalId)).size !== cards.length ||
    new Set(cards.map((c) => c.slug)).size !== cards.length
  )
    throw new Error("Duplicate catalog ID or slug");
  return cards;
}

export function selectFormatChecks(
  data: unknown,
  options: {
    previous?: unknown;
    flagged?: boolean;
    legacyRarities?: boolean;
    slugs: string[];
    printings?: unknown;
  },
) {
  const cards = unpack(data);
  const old =
    options.previous === undefined
      ? undefined
      : new Map(unpack(options.previous).map((c) => [c.canonicalId, c]));
  const explicit = new Set(options.slugs);
  if (!old && !options.flagged && !options.legacyRarities && !explicit.size)
    throw new Error("Select --previous, --flagged, --legacy-rarities or --slug");
  const identities =
    options.printings === undefined ? undefined : physical.parse(options.printings);
  if (identities) {
    const { provenance } = z.object({ provenance: z.object({ sha256: title }) }).parse(data);
    if (provenance.sha256 !== identities.catalogSha256)
      throw new Error("Printing revision mismatch");
  }
  if (options.legacyRarities) {
    // Isolate cards whose classification changes when T (legacy Basic)
    // is confused with S (Super Rare). An ordinary reprint settles the question.
    for (const c of cards) {
      const rows = identities?.printingsByCanonicalId[c.canonicalId];
      if (!rows) throw new Error("Missing printing list for " + c.slug);
      const rarities = new Set(rows.map((p) => p.rarity));
      if ((rarities.has("S") || rarities.has("T")) && !["B", "C", "R"].some((r) => rarities.has(r)))
        explicit.add(c.slug);
    }
  }
  const selected = cards.filter((c) => {
    if (explicit.delete(c.slug)) return true;
    const before = old?.get(c.canonicalId);
    if (old && (!before || c.name !== before.name || c.pitch !== before.pitch)) return true;
    return formats.some((k) => {
      const flags = local(c, k);
      return (
        (options.flagged &&
          (flags.banned || flags.suspended || flags.livingLegend || flags.restricted)) ||
        (before && !isDeepStrictEqual(flags, local(before, k)))
      );
    });
  });
  if (explicit.size) throw new Error("Unknown card slug(s) " + [...explicit].join(", "));
  if (!identities) return selected;
  return selected.map((c) => {
    const rows = identities.printingsByCanonicalId[c.canonicalId];
    if (!rows) throw new Error("Missing printing list for " + c.slug);
    return { ...c, collectors: [...new Set(rows.map((p) => p.collectorNumber))] };
  });
}

const apiId = z.string().regex(/^[a-zA-Z0-9_-]+$/);
const hits = z.object({
  count: z.number().int().nonnegative(),
  next: z.string().nullable(),
  results: z.array(
    z.object({
      card_id: apiId,
      print_id: title.optional(),
      printed_name: z.string(),
      printed_pitch: z.number().int().nullable(),
      is_published: z.boolean(),
    }),
  ),
});
const status = z.enum(["legal", "banned", "not legal", "restricted"]);
const observation = z.object({
  day: z.iso.date(),
  id: apiId,
  name: title,
  pitch,
  printing: z.object({ id: title, position: z.number(), coreName: title.optional() }).optional(),
  formats: z.record(z.enum(formats), status),
});
type Observation = z.infer<typeof observation>;
const details = z.object({
  count: z.literal(1),
  results: z.tuple([
    z.object({
      card_id: apiId,
      cores: z.array(z.object({ name: title, pitch: z.string(), layout_position: z.number() })),
      card_prints: z.unknown(),
      card_legality: z.record(z.string(), z.object({ legality: z.string() })),
    }),
  ]),
});

// A name search may return the front of a double-faced card or too many
// unrelated matches. Only accept a fallback tied to the same English printing.
const englishPrinting = z.object({
  print_id: title,
  print_language: z.literal("en"),
  is_published: z.literal(true),
  faces: z.array(
    z.object({
      printed_name: title,
      printed_pitch: z.number().int().nullable(),
      layout_position: z.number(),
    }),
  ),
});
function isPrinting(code: string, id: string) {
  const number = id.replace(/^U-/, "").replace(/-(RF|CF|GF|MV|TF|AA|EA)$/, "");
  return number === code;
}

function printedFace(c: Card, item: z.infer<typeof details>["results"][0], allowed: Set<string>) {
  const editions = z.array(z.unknown()).parse(item.card_prints);
  for (const entry of editions) {
    const printed = englishPrinting.safeParse(entry);
    if (!printed.success || !allowed.has(printed.data.print_id)) continue;
    // Both sides of a judge promo can have the same title (JDG093).
    // Only a position with an actual card definition can resolve the query.
    const matches = printed.data.faces.filter(
      (f) =>
        f.printed_name === c.name &&
        String(f.printed_pitch ?? "") === c.pitch &&
        item.cores.some(
          (core) => core.layout_position === f.layout_position && core.pitch === c.pitch,
        ),
    );
    if (matches.length !== 1) continue;
    const position = matches[0].layout_position;
    const cores = item.cores.filter(
      (core) => core.layout_position === position && core.pitch === c.pitch,
    );
    if (cores.length !== 1) continue;
    const coreName = cores[0].name;
    return { id: printed.data.print_id, position, ...(coreName !== c.name ? { coreName } : {}) };
  }
  throw new Error("No matching published English printing and face");
}

export function cardVaultReader(request: VaultRequest) {
  const searches = new Map<string, z.infer<typeof hits>>();
  async function search(q: string) {
    let result = searches.get(q);
    if (!result) {
      const url = new URL("advanced-search/", base);
      url.search = new URLSearchParams({ q, page_size: "60", orderby: "name" }).toString();
      result = hits.parse(await request(url));
      searches.set(q, result);
    }
    if (result.next !== null || result.count !== result.results.length) return [];
    return result.results.filter((r) => r.is_published);
  }
  return async (c: Card, day: string): Promise<Observation> => {
    const named = (await search(c.name)).filter(
      (row) => row.printed_name === c.name && String(row.printed_pitch ?? "") === c.pitch,
    );
    let matches = named;
    if (!named.length) {
      for (const code of c.collectors ?? []) {
        matches = (await search(code)).filter(
          (row) => row.print_id && isPrinting(code, row.print_id),
        );
        if (matches.length) break;
      }
    }
    const ids = new Set(matches.map((row) => row.card_id));
    if (ids.size !== 1) throw new Error("Expected one published Card Vault ID, found " + ids.size);
    const [id] = ids;
    const [item] = details.parse(await request(new URL("card_id/" + id + "/", base))).results;
    if (item.card_id !== id) throw new Error("Card Vault identity mismatch");
    const front = item.cores.filter((core) => core.layout_position === 10);
    const exact =
      named.length > 0 &&
      front.length === 1 &&
      front[0].name === c.name &&
      front[0].pitch === c.pitch;
    const allowed = new Set(
      matches.flatMap((row) => {
        const printId = row.print_id;
        return printId && c.collectors?.some((code) => isPrinting(code, printId)) ? [printId] : [];
      }),
    );
    return observation.parse({
      day,
      id,
      name: c.name,
      pitch: c.pitch,
      ...(exact ? {} : { printing: printedFace(c, item, allowed) }),
      formats: Object.fromEntries(formats.map((k) => [k, item.card_legality[labels[k]]?.legality])),
    });
  };
}

function compare(c: Card, r: Observation) {
  const conflicts: string[] = [];
  const reasons: string[] = [];
  for (const key of formats) {
    const flags = local(c, key);
    const current = !isFleshAndBloodFormatPlayable(flags)
      ? "unavailable"
      : flags.restricted
        ? "restricted"
        : "legal";
    const source = r.formats[key];
    const expected = source === "banned" || source === "not legal" ? "unavailable" : source;
    if (current !== expected) conflicts.push(key);
    else if (flags.banned !== (source === "banned")) reasons.push(key);
  }
  return {
    slug: c.slug,
    source: base + "card_id/" + r.id + "/",
    day: r.day,
    local: c.legalities ?? {},
    publisher: r.formats,
    ...(r.printing ? { printing: r.printing } : {}),
    conflicts,
    reasons,
  };
}

// Save only the five registration results and identity. No rule text or media.
// Each observation is written once. A same-day restart skips completed queries.
export async function auditFormats(
  cards: Card[],
  dir: string,
  live?: { day: string; request: VaultRequest },
) {
  if (live) await mkdir(dir, { recursive: true });
  const readLive = live && cardVaultReader(live.request);
  const entries: ReturnType<typeof compare>[] = [];
  const failures: { slug: string; problem: string }[] = [];
  for (const c of cards) {
    const file = join(dir, c.slug + ".json");
    try {
      const text = await readFile(file, "utf8").catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT" && readLive) return undefined;
        throw error;
      });
      let r: Observation;
      if (text === undefined) {
        if (!live || !readLive) throw new Error("Missing observation");
        r = await readLive(c, live.day);
        await writeFile(file, JSON.stringify(r) + "\n", { flag: "wx" });
      } else {
        r = observation.parse(JSON.parse(text));
        if (r.name !== c.name || r.pitch !== c.pitch)
          throw new Error("Cached name or pitch mismatch");
        const printedId = r.printing?.id;
        if (printedId && !c.collectors?.some((code) => isPrinting(code, printedId)))
          throw new Error("Cached printing no longer belongs to this card");
        if (live && live.day !== r.day)
          throw new Error("Stale Card Vault evidence. Use a fresh directory.");
      }
      entries.push(compare(c, r));
    } catch (e) {
      failures.push({ slug: c.slug, problem: e instanceof Error ? e.message : String(e) });
      if (e instanceof SourceUnavailable) break;
    }
  }
  return {
    selected: cards.length,
    checked: entries.length,
    conflicts: entries.flatMap((r) => r.conflicts.map((k) => r.slug + "/" + k)),
    differentReasons: entries.flatMap((r) => r.reasons.map((k) => r.slug + "/" + k)),
    differentNames: entries.filter((e) => e.printing?.coreName).map((e) => e.slug),
    failures,
    entries,
  };
}
