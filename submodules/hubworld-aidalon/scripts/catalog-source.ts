import { createHash } from "node:crypto";
import type { RegistrationCard } from "../src/cards/reference";

export const gallery = "https://decksmith.app/hubworldaidalon/cards";
export const concordance = "https://aidalononline.com/api/cards";
const prefix = gallery + "/prime-collective/";
const imagePrefix = "https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/";

export function listPages(html: string) {
  const links = new Set<string>();
  new HTMLRewriter()
    .on("a[href]", {
      element(el) {
        const url = new URL(el.getAttribute("href")!, gallery);
        if (!url.href.startsWith(gallery + "/")) return;
        if (!url.href.startsWith(prefix) || !/^[a-z0-9-]+$/.test(url.href.slice(prefix.length))) {
          throw new Error("Review unrecognized Hubworld set or URL " + url.href);
        }
        if (links.has(url.href)) throw new Error("Duplicate Hubworld page " + url.href);
        links.add(url.href);
      },
    })
    .transform(html);
  if (!links.size) throw new Error("Missing Prime Collective listing");
  return [...links];
}

function tidy(text: string) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalized(value: string) {
  return value
    .normalize("NFC")
    .toLowerCase()
    .replace(/[“”]/g, '"')
    .replaceAll("’", "'");
}

// Verify IDs by title against an independent public index. Page order is not a printing ID.
export function idsFromIndex(raw: unknown) {
  if (!raw || typeof raw !== "object" || !("cards" in raw) || !Array.isArray(raw.cards))
    throw new Error("Invalid Hubworld ID index");
  const byName = new Map<string, string>();
  const seen = new Set<string>();
  for (const card of raw.cards) {
    if (
      typeof card?.name !== "string" ||
      !card.name.trim() ||
      typeof card.id !== "string" ||
      !/^prc-\d{3}$/i.test(card.id)
    )
      throw new Error("Review unknown Hubworld ID");
    const id = card.id.toUpperCase();
    const key = normalized(card.name);
    if (seen.has(id) || byName.has(key)) throw new Error("Ambiguous Hubworld ID or title " + key);
    seen.add(id);
    byName.set(key, id);
  }
  return byName;
}

export function readCard(
  html: string,
  page: string,
  ids: ReadonlyMap<string, string>,
): RegistrationCard {
  const reader = new HTMLRewriter();
  const fail = (reason: string): never => {
    throw new Error(page + " — " + reason);
  };
  function sections(selector: string) {
    const values: string[] = [];
    let current = "";
    reader.on(selector, {
      element(e) {
        current = "";
        e.onEndTag(() => {
          values.push(tidy(current));
        });
      },
      text(chunk) {
        current += chunk.text;
      },
    });
    return values;
  }
  let url: string | undefined;
  const images: string[] = [];
  reader.on("meta[property='og:url']", {
    element(e) {
      url = e.getAttribute("content") ?? undefined;
    },
  });
  reader.on("img[src]", {
    element(e) {
      const src = e.getAttribute("src")!;
      if (src.startsWith(imagePrefix)) images.push(src);
    },
  });
  const titles = sections("h1 div");
  const icons = sections("h1 svg title");
  const effects = sections("div[class*='bg-white/60'] > div");
  const ciphers = sections("div.bg-purple-300 > div");
  const fields = new Map<string, string[]>();
  let key = "";
  let value = "";
  reader.on("div.flex.justify-between .uppercase", {
    element() {
      key = "";
    },
    text(chunk) {
      key += chunk.text;
    },
  });
  reader.on("div.flex.justify-between .bg-neutral-50", {
    element(e) {
      value = "";
      e.onEndTag(() => {
        const name = tidy(key);
        fields.set(name, [...(fields.get(name) ?? []), tidy(value)]);
      });
    },
    text(chunk) {
      value += chunk.text;
    },
  });
  reader.transform(html);
  if (
    url !== page ||
    images.length !== 1 ||
    !images[0].startsWith(imagePrefix + page.slice(prefix.length) + "/")
  )
    fail("invalid page identity or image link");
  const values = (field: string) => fields.get(field) ?? fail("missing " + field);
  const one = (field: string) =>
    (values(field).length === 1 && values(field)[0]) || fail("expected one " + field);
  const number = (field: string) => {
    const text = one(field);
    const match = /(?:^|\s)(\d+)$/.exec(text);
    return match ? Number(match[1]) : fail("invalid " + field);
  };
  if (one("Set") !== "Prime Collective") fail("unexpected set");
  const kind = one("Type").toLowerCase();
  if (
    kind !== "agent" &&
    kind !== "seeker" &&
    kind !== "obstacle" &&
    kind !== "source" &&
    kind !== "moment"
  )
    return fail("unknown type " + kind);
  const unique = icons.includes("Unique");
  const name = titles[0]?.replace(/^Unique\s*/, "").trim();
  if (!name || titles.length > 2) fail("missing or ambiguous title");
  const id = ids.get(normalized(name)) ?? fail("no ID for " + name);
  const affiliation = one("Affiliation").replace(/^\S+\s+/, "");
  const collection = fields.get("Collection Icons") ?? [];
  const draws = collection.filter((v) => v === "Draw Draw").length;
  const shards = collection.filter((v) => v === "Shard Shard").length;
  if (shards + draws !== collection.length) fail("unknown collection icon");
  if (effects.length + ciphers.length === 0) fail("review missing card text");
  const pips = kind === "agent" ? undefined : number("Affiliation Pips");
  if (pips !== undefined && (pips < 1 || pips > 6)) fail("unrecognized pip count");
  return {
    id,
    name,
    ...(titles[1] ? { subtitle: titles[1] } : {}),
    type: kind,
    affiliation,
    ...(pips === undefined ? {} : { pips }),
    traits: values("Traits"),
    artists: values("Illustrator"),
    ...(unique ? { unique } : {}),
    ...(kind === "seeker"
      ? { councilLimit: number("Council Limit"), shardLimit: number("Shard Limit") }
      : { cost: number("Shard Cost") }),
    ...(["obstacle", "agent"].includes(kind) ? { barrier: number("Barrier Cost") } : {}),
    ...(kind !== "seeker" && kind !== "moment" ? { scrap: number("Scrap Cost") } : {}),
    ...(draws ? { collectCards: draws } : {}),
    ...(shards ? { collectShards: shards } : {}),
    page,
    image: images[0],
    rulesSha256: createHash("sha256").update(JSON.stringify({ effects, ciphers })).digest("hex"),
  };
}

export function reconcile(
  records: RegistrationCard[],
  ids: ReadonlyMap<string, string>,
  previous: readonly RegistrationCard[],
) {
  const incoming = new Map(records.map((card) => [card.id, card]));
  if (
    !records.length ||
    incoming.size !== records.length ||
    ids.size !== incoming.size ||
    [...ids.values()].some((id) => !incoming.has(id))
  ) {
    throw new Error("Incomplete or duplicate Prime Collective printing IDs");
  }
  for (const card of previous) {
    const next = incoming.get(card.id);
    if (
      !next ||
      next.page !== card.page ||
      next.type !== card.type ||
      normalized(next.name) !== normalized(card.name)
    )
      throw new Error("Review removed or reassigned printing " + card.id);
  }
  return records.toSorted((a, b) => a.id.localeCompare(b.id, "en"));
}
