import { Database } from "bun:sqlite";
import { dirname, join } from "node:path";
import { deserialize } from "node:v8";
import type { FleshAndBloodCard, FabPublicCardIdentity } from "@tcg/flesh-and-blood-types";
import type { CatalogIndex } from "./catalog-index.ts";
import type { FleshAndBloodCatalogCard } from "@tcg/flesh-and-blood-types/catalog";
import type { FleshAndBloodDeckLibraryCard } from "../deck-library.ts";
import { closeCreatedObjectDependencies } from "../match-program.ts";
import { selectFabPresentationRecords, type FabCardPresentationRecord } from "../presentation.ts";
export { fabDefaultPrintingId } from "../cdn.ts";

// Resolve the catalog relative to the entry point in both the API and match workers.
const db = new Database(join(dirname(Bun.main), "fab.sqlite"), { readonly: true });
const lookup = db.query<{ data: Uint8Array }, [string]>("SELECT data FROM records WHERE id = ?");
function read<T>(id: string): T {
  const row = lookup.get(id);
  if (!row) throw new Error("Missing FAB catalog record: " + id);
  return deserialize(row.data);
}

const index = read<CatalogIndex>("index");

export const fabSets = index.sets;
export const fabPhysicalIds = index.physical;
export const fleshAndBloodPublicCardIdentities = read<readonly FabPublicCardIdentity[]>("public");

// Keep repeated deck lookups cheap without retaining a full scan in every worker.
function cachedReader<T>(prefix: string, ids: ReadonlySet<string>) {
  const cache = new Map<string, T>();
  return (key: string): T | undefined => {
    if (!ids.has(key)) return undefined;
    const cached = cache.get(key);
    if (cached) return cached;
    const card = read<T>(prefix + key);
    if (cache.size >= 512) cache.delete(cache.keys().next().value!);
    cache.set(key, card);
    return card;
  };
}

const canonicalIds = index.ids;
const cardById = cachedReader<FleshAndBloodCatalogCard>("card:", canonicalIds);
export const fleshAndBloodCardsByCanonicalId = {
  get: cardById,
  has: (id: string) => canonicalIds.has(id),
  keys: () => canonicalIds.keys(),
  *values() {
    for (const id of canonicalIds) yield cardById(id)!;
  },
};
export const fleshAndBloodCardsByPrintingId = {
  get(id: string) {
    const key = index.printing.get(id);
    return key ? cardById(key) : undefined;
  },
};
export function getFleshAndBloodCard(id: string) {
  return (
    cardById(id) ?? fleshAndBloodCardsByPrintingId.get(id) ?? cardById(index.slug.get(id) ?? "")
  );
}
export function getFleshAndBloodPhysicalCanonicalId(id: string) {
  return index.resolved.get(id);
}
export function listFabPhysicalCards(): readonly FleshAndBloodCatalogCard[] {
  return [...fabPhysicalIds].map((id) => cardById(id)!);
}
const deck = read<Omit<FleshAndBloodDeckLibraryCard, "runtime">[]>("deck");
const runtime = cachedReader<FleshAndBloodCard>("runtime:", index.structured);
export const getFabStructuredCard = runtime;
export const fleshAndBloodDeckCardLibrary: readonly FleshAndBloodDeckLibraryCard[] = deck.map(
  (card) => ({
    ...card,
    get runtime() {
      return runtime(card.canonicalId)!;
    },
  }),
);

export async function loadFleshAndBloodStructuredCards(ids: readonly string[]) {
  const initial = new Map<string, FleshAndBloodCard>();
  for (const id of ids) {
    const canonical = getFleshAndBloodPhysicalCanonicalId(id);
    const card = canonical && runtime(canonical);
    if (card) initial.set(card.canonicalId, card);
  }
  if (!initial.size) return initial;
  return closeCreatedObjectDependencies(initial, index.tokens, (slug) => {
    const id = index.dependencies.get(slug);
    const card = id && (initial.get(id) ?? runtime(id));
    if (!card) throw new Error("Missing FAB dependency: " + slug);
    return card;
  });
}

let aliases: Record<string, string> | undefined;
export function selectCurrentFabPresentationRecords(
  references: readonly string[],
  printingIds: readonly string[],
) {
  aliases ??= read<Record<string, string>>("aliases");
  const records: Record<string, FabCardPresentationRecord> = {};
  const ids = new Set([...references, ...printingIds]);
  for (const id of ids) {
    const canonical = canonicalIds.has(id)
      ? id
      : Object.hasOwn(aliases, id)
        ? aliases[id]
        : undefined;
    if (!canonical || records[canonical]) continue;
    const record = read<FabCardPresentationRecord>("art:" + canonical);
    records[canonical] = record;
    for (const face of Object.values(record.faces ?? {})) ids.add(face);
  }
  return selectFabPresentationRecords({ records, aliases }, references, printingIds);
}
