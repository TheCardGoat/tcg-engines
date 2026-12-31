import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

// Set order also fixes path prefixes, which must survive later product releases.
export const releases = [
  "SOR",
  "SHD",
  "TWI",
  "JTL",
  "LOF",
  "IBH",
  "SEC",
  "LAW",
  "TS26",
  "ASH",
  "HMW",
  "IC27",
];
const endpoint = "https://api.swu-db.com";
const lower = (values) => values?.map((v) => v.toLowerCase());
const key = (v) => JSON.stringify([v.Type, v.Name, v.Subtitle]);
const normalized = (s) => s?.trim().replaceAll("C-3P0", "C-3PO").replaceAll("’", "'");

async function get(resource, file, options) {
  if (options.input) return JSON.parse(await fs.readFile(path.join(options.input, file), "utf8"));
  const response = await fetch(endpoint + resource, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`${resource} returned ${response.status}`);
  const data = await response.json();
  if (options.snapshot) {
    await fs.mkdir(options.snapshot, { recursive: true });
    await fs.writeFile(path.join(options.snapshot, file), JSON.stringify(data));
  }
  return data;
}

export async function fetchSets(options) {
  const sets = await get("/sets", "setlist.json", options);
  const baseSets = new Map(sets.filter((set) => set.isBaseSet).map((set) => [set.setId, set]));
  const unknown = [...baseSets.keys()].filter((id) => !releases.includes(id));
  if (unknown.length) throw new Error(`Review new sets before importing: ${unknown.join(", ")}`);
  const ids = new Set();
  const result = [];
  for (const id of releases) {
    const set = baseSets.get(id);
    if (!set) throw new Error(`Missing set ${id}`);
    const page = await get("/cards/" + id.toLowerCase(), id.toLowerCase() + ".json", options);
    result.push(validateSet(set, page, ids));
  }
  return result;
}

// Early validation keeps partial downloads, ambiguous variants and ID changes
// out of all generated files. No images are retrieved.
export function validateSet(set, page, ids = new Set()) {
  const code = set.setId;
  if (!Array.isArray(page.data) || !page.data.length || page.data.length !== page.total_cards)
    throw new Error(`Incomplete response for ${code}`);
  const rows = [...page.data].sort((a, b) => a.cid.localeCompare(b.cid));
  const parents = new Map();
  const byName = new Map();
  const prints = new Set();
  const numbers = new Set();
  for (const row of rows) {
    if (
      row.Set !== code ||
      !/^\d{10}$/.test(row.cid) ||
      ids.has(row.cid) ||
      !row.Name ||
      !row.VariantType ||
      !row.Type ||
      !row.Rarity ||
      !/^T?\d+F?$/.test(row.Number) ||
      !row.FrontArt ||
      new URL(row.FrontArt).origin !== "https://cdn.swu-db.com"
    )
      throw new Error(`Invalid or duplicate ${code} card ${row.cid}`);
    ids.add(row.cid);
    if (prints.has(row.Number)) throw new Error(`Repeated printing ${code} ${row.Number}`);
    prints.add(row.Number);
    if (row.VariantType !== "Normal") continue;
    if (row.Number.startsWith("T") !== row.Type.split(" ").includes("Token"))
      throw new Error(`Bad token ${row.cid}`);
    if (!row.Type.split(" ").includes("Token")) numbers.add(Number(row.Number));
    const matches = byName.get(key(row)) ?? [];
    matches.push(row);
    byName.set(key(row), matches);
    parents.set(row.cid, { row, variants: [] });
  }
  if (
    numbers.size !== set.numberCards ||
    Math.min(...numbers) !== 1 ||
    Math.max(...numbers) !== set.numberCards
  )
    throw new Error(`Incomplete collector sequence in ${code}`);
  for (const row of rows) {
    if (row.VariantType === "Normal") continue;
    const matches = byName.get(key(row));
    // HMW has three mechanically identical Beast tokens. Their three
    // Hyperspace printings follow T03–05 in the same order at T08–10.
    const paired =
      code === "HMW" && row.Name === "Beast" && /^T(08|09|10)$/.test(row.Number)
        ? matches?.find((p) => Number(p.Number.slice(1)) + 5 === Number(row.Number.slice(1)))
        : matches?.length === 1
          ? matches[0]
          : undefined;
    if (!paired) throw new Error(`Unknown variant parent for ${row.cid} ${row.Name}`);
    parents.get(paired.cid).variants.push(row);
  }
  // Prices and source-order changes never dirty the release record.
  const hash = createHash("sha256");
  for (const row of rows)
    hash.update(
      JSON.stringify(
        Object.entries(row)
          .filter(([name]) => !name.endsWith("Price") && name !== "tcgplayerId")
          .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
      ),
    );
  return { code, parents, metadataSha256: hash.digest("hex"), count: rows.length };
}

export function asPrinting(row) {
  const primary = row.VariantType === "Normal" && !row.Type.split(" ").includes("Token");
  const collectorNumber = row.Number.replace(/^0+(?=\d)/, "");
  return {
    id: primary ? row.Set + "_" + collectorNumber.padStart(3, "0") : row.cid,
    artId: "swu-db:" + row.cid,
    setCode: row.Set,
    collectorNumber,
    rarity: row.Rarity.toLowerCase(),
    imageUrl: row.FrontArt,
  };
}

function integer(row, prop) {
  if (row[prop] == null) return undefined;
  if (!/^-?\d+$/.test(row[prop])) throw new Error(`Invalid ${prop} on ${row.cid}`);
  return Number(row[prop]);
}

export function baseTraits(row) {
  const location = normalized(row.Subtitle)?.toLowerCase();
  const traits = lower(row.Traits)?.map(normalized);
  if (!location || location.includes(" // ") || (traits?.length && !traits.includes(location)))
    throw new Error("Review base location for " + row.cid);
  return traits?.length ? traits : [location];
}

const standaloneKeywords =
  /^(Ambush|Grit|Hidden|Overwhelm|Raid|Restore|Saboteur|Sentinel|Shielded|Fortify|Support)(?:\s+\d+)?$/i;

// Some rows omit the index altogether. Only infer unconditional, standalone
// keyword lines. Do not infer a grant from a condition, action or trigger.
function keywordLines(face) {
  return String(face ?? "")
    .split("\n")
    .flatMap((line) => {
      const names = line
        .replace(/\([^()]*\)/g, ",")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      return names.every((name) => standaloneKeywords.test(name))
        ? names.map((name) => name.split(/\s/)[0].toLowerCase())
        : [];
    });
}

export function asCard(row) {
  const [title, backSideTitle] = normalized(row.Name).split(" // ");
  // CR 3.2.1: on bases the provider's Subtitle is a location trait.
  // Retain legacy title IDs to keep reprints eligible across rotation.
  const [subtitle, backSideSubtitle] =
    row.Type === "Base" ? [] : (normalized(row.Subtitle)?.split(" // ") ?? []);
  const types = row.Type.toLowerCase().split(" ");
  const isToken = types.includes("token");
  const upgrade = types.includes("upgrade");
  if (upgrade && isToken) types.reverse();
  const cardType = types[0];
  const setId = { set: row.Set, ...(!isToken && { number: Number(row.Number) }) };
  const internalName = (title + (subtitle ? "#" + subtitle : ""))
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\w\s#]|_/g, "")
    .replace(/\s/g, "-");
  // The database indexes keyword references (including conditional grants).
  // Only lines that actually print a keyword confer that keyword at setup.
  const face = cardType === "leader" ? row.BackText : row.FrontText;
  const indexed = lower(row.Keywords)?.filter(
    (kw) =>
      /^[a-z]+$/.test(kw) &&
      new RegExp(`(?:^|\\n|,\\s*)\\s*${kw}(?:\\s*\\d+)?(?:\\s*\\(|[.,\\n]|\\s*$)`, "im").test(
        face ?? "",
      ),
  );
  const keywords = indexed ?? [...new Set(keywordLines(face))];
  const traits = cardType === "base" ? baseTraits(row) : lower(row.Traits);
  const splitLeader = row.cid === "1535458352";
  if (backSideTitle && !splitLeader) throw new Error(`Review split leader ${row.cid}`);
  const power = integer(row, "Power");
  const hp = integer(row, "HP");
  return {
    title,
    subtitle,
    backSideTitle,
    backSideSubtitle,
    cost: integer(row, "Cost"),
    ...(upgrade ? { upgradePower: power ?? 0, upgradeHp: hp ?? 0 } : { hp, power }),
    text: normalized(row.FrontText),
    deployBox: normalized(row.BackText),
    epicAction: normalized(row.EpicAction),
    unique: row.Unique,
    id: row.cid,
    rarity: row.Rarity.toLowerCase(),
    aspects: lower(row.Aspects),
    traits: splitLeader ? ["imperial", "official"] : traits,
    backSideTraits: splitLeader ? ["imperial", "vehicle", "capital ship"] : undefined,
    arena: row.Type === "Token Unit" && row.Name === "Beast" ? "ground" : lower(row.Arenas)?.[0],
    keywords: keywords.length ? keywords : indexed,
    types,
    setId,
    setCodes: isToken ? undefined : [setId],
    internalName,
    cardType,
    canonicalId: internalName,
    slug: internalName.replaceAll("#", "-"),
    name: title,
    printings: [asPrinting(row)],
  };
}
