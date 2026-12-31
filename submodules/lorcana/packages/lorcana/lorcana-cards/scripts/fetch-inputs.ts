#!/usr/bin/env bun
/**
 * Fetch Inputs Script
 *
 * Fetches card data from external APIs and saves to data/inputs/:
 * - Ravensburger API: Official card catalog (stats, images, variants)
 * - Lorcast API: Card text with symbols ({S}, {I}, {D})
 *
 * Usage:
 *   bun scripts/fetch-inputs.ts [--out path]
 */

import fs from "node:fs";
import path from "node:path";

const OUTPUT_DIR = path.resolve(__dirname, "../data/inputs");
const RAVENSBURGER_BASE_URL = "https://api.lorcana.ravensburger.com/v3/catalog";
const LORCAST_SETS_URL = "https://api.lorcast.com/v0/sets";

// Supported locales for Ravensburger API
const SUPPORTED_LOCALES = ["en", "de", "fr", "it"] as const;
type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

function catalogFile(locale: SupportedLocale) {
  return locale === "en" ? "ravensburger-input.json" : "ravensburger-input-" + locale + ".json";
}

const lorcastFile = "lorcast-input.json";
const inputFiles = [...SUPPORTED_LOCALES.map(catalogFile), lorcastFile];

function rows(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value) || !value.length) throw new Error("Missing or empty " + label);
  return value;
}

function field(value: unknown, key: string): unknown {
  if (typeof value !== "object" || value === null || !Object.hasOwn(value, key)) {
    throw new Error("Missing " + key);
  }
  return Reflect.get(value, key);
}

function uniqueIds(entries: unknown[], key: string): Set<string> {
  const ids = new Set<string>();
  for (const entry of entries) {
    const id = field(entry, key);
    if (
      key === "culture_invariant_id"
        ? !Number.isSafeInteger(id)
        : typeof id !== "string" || !id.trim()
    ) {
      throw new Error("Invalid " + key);
    }
    if (ids.has(String(id))) throw new Error("Duplicate " + key + " " + id);
    ids.add(String(id));
  }
  return ids;
}

function inputIds(filename: string, value: unknown): Set<string> {
  if (filename === lorcastFile) return uniqueIds(rows(value, filename), "id");
  const sets = uniqueIds(rows(field(value, "card_sets"), "card_sets"), "id");
  const cards = field(value, "cards");
  const playable = ["actions", "characters", "items", "locations"].flatMap((key) =>
    rows(field(cards, key), key),
  );
  for (const card of playable) {
    const identifier = field(card, "card_identifier");
    if (typeof identifier !== "string" || !identifier.trim())
      throw new Error("Missing card_identifier");
    for (const set of rows(field(card, "card_sets"), "card_sets")) {
      if (typeof set !== "string" || !sets.has(set)) throw new Error("Unknown set " + set);
    }
  }
  return uniqueIds(playable, "culture_invariant_id");
}

// Fail before replacing any input, even when a partial page still returns HTTP 200.
// A real removal needs a review against an isolated --out snapshot.
export function saveInputs(directory: string, inputs: ReadonlyMap<string, unknown>): void {
  const previous = new Map<string, string>();
  for (const filename of inputFiles) {
    const next = inputIds(filename, inputs.get(filename));
    const file = path.join(directory, filename);
    if (!fs.existsSync(file)) continue;
    const original = fs.readFileSync(file, "utf8");
    previous.set(filename, original);
    const removed = [...inputIds(filename, JSON.parse(original))].filter((id) => !next.has(id));
    if (removed.length) {
      throw new Error(
        filename + " lost " + removed.length + " IDs, including " + removed.slice(0, 5).join(", "),
      );
    }
  }

  fs.mkdirSync(directory, { recursive: true });
  const stage = fs.mkdtempSync(path.join(directory, ".fetch-"));
  const installed: string[] = [];
  try {
    for (const filename of inputFiles) {
      fs.writeFileSync(path.join(stage, filename), JSON.stringify(inputs.get(filename), null, 2));
    }
    for (const filename of inputFiles) {
      fs.renameSync(path.join(stage, filename), path.join(directory, filename));
      installed.push(filename);
    }
  } catch (error) {
    for (const filename of installed) {
      const file = path.join(directory, filename);
      const old = previous.get(filename);
      if (old === undefined) fs.unlinkSync(file);
      else fs.writeFileSync(file, old);
    }
    throw error;
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}

/**
 * Fetch with retry logic
 */
async function fetchWithRetry(url: string, retries = 3, delay = 1000): Promise<Response> {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(45_000) });
      if (response.ok) {
        return response;
      }
      if (response.status === 429) {
        // Rate limited, wait longer
        console.log(`  ⏳ Rate limited, waiting ${delay * 2}ms...`);
        await new Promise((r) => setTimeout(r, delay * 2));
        continue;
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText} - ${url}`);
    } catch (error) {
      if (i === retries - 1) {
        const msg = error instanceof Error ? error.message : String(error);
        throw new Error(`${msg} (URL: ${url})`);
      }
      console.log(`  ⚠️ Retry ${i + 1}/${retries} after error...`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw new Error("Too many rate limits for " + url);
}

/**
 * Fetch Ravensburger card catalog for a specific locale
 */
async function fetchRavensburger(inputs: Map<string, unknown>): Promise<void> {
  for (const locale of SUPPORTED_LOCALES) {
    const url = RAVENSBURGER_BASE_URL + "/" + locale;
    console.log("Fetching " + url);
    const response = await fetchWithRetry(url);
    inputs.set(catalogFile(locale), await response.json());
    if (locale !== SUPPORTED_LOCALES.at(-1)) await Bun.sleep(500);
  }
}

/**
 * Fetch all cards from Lorcast API (all sets)
 */
async function fetchLorcast(inputs: Map<string, unknown>): Promise<void> {
  console.log("\n📖 Fetching Lorcast cards...");

  // First, get all sets
  console.log(`  Fetching sets from ${LORCAST_SETS_URL}...`);
  const setsResponse = await fetchWithRetry(LORCAST_SETS_URL);
  const sets = uniqueIds(rows(field(await setsResponse.json(), "results"), "Lorcast sets"), "id");

  // Fetch cards from each set (fail-fast: no partial success if any set API fails)
  const allCards: unknown[] = [];

  for (const set of sets) {
    const url = `https://api.lorcast.com/v0/sets/${encodeURIComponent(set)}/cards`;
    console.log(`  Fetching ${set}...`);

    const response = await fetchWithRetry(url);
    const cards = rows(await response.json(), "Lorcast set " + set);
    if (cards.some((card) => field(field(card, "set"), "id") !== set)) {
      throw new Error("Wrong Lorcast set returned for " + set);
    }
    allCards.push(...cards);
    console.log(`    → ${cards.length} cards`);

    // Small delay to avoid rate limiting
    await new Promise((r) => setTimeout(r, 200));
  }

  inputs.set(lorcastFile, allCards);
  console.log(`  📊 ${allCards.length} total cards`);
}

/**
 * Main function
 */
async function main(): Promise<void> {
  console.log("🔄 Fetching card data from APIs...");

  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== "--out" || !args[1]?.trim())) {
    throw new Error("Usage: bun scripts/fetch-inputs.ts [--out directory]");
  }
  const output = args.length ? path.resolve(args[1]) : OUTPUT_DIR;
  const inputs = new Map<string, unknown>();
  await Promise.all([fetchRavensburger(inputs), fetchLorcast(inputs)]);
  saveInputs(output, inputs);
  console.log("Saved all inputs to " + output);
}

if (import.meta.main) await main();
