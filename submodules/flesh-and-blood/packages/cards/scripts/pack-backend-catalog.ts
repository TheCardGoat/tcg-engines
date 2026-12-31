import type { CatalogIndex } from "../src/server/catalog-index.ts";
import { fabPhysicalIds, fabSets } from "../src/catalog-lookup.ts";
import { Database } from "bun:sqlite";
import { mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { serialize } from "node:v8";
import {
  allFleshAndBloodCatalogCards,
  fleshAndBloodCatalogIdentityProjection,
  fleshAndBloodPublicCardIdentities,
} from "../src/catalog.ts";
import { tokenSlugs } from "../src/created-object-dependencies.ts";
import { fabPresentationCatalog } from "../src/presentation-catalog.ts";
import {
  loadFleshAndBloodStructuredCards,
  PHYSICAL_STRUCTURED_CARDS_BY_CANONICAL_ID as registry,
} from "../src/runtime-registry.ts";

// Compile from the same projections as authoring. Resolve ambiguous dependencies
// here, where the complete registry is available, never by scanning during play.
const program = await loadFleshAndBloodStructuredCards([...registry.keys()]);
const output = process.argv[2];
if (!output) throw new Error("Expected output path for the FAB backend catalog");
mkdirSync(dirname(output), { recursive: true });
const staging = output + "." + process.pid;
const db = new Database(staging, { create: true });
try {
  db.exec("CREATE TABLE records (id TEXT PRIMARY KEY, data BLOB NOT NULL)");
  const insert = db.prepare("INSERT INTO records VALUES (?, ?)");
  // Build and runtime use the same Bun image version. Unlike JSON, this
  // preserves Maps, Sets, and explicit undefined values in authored effects.
  const put = (id: string, value: unknown) => insert.run(id, serialize(value));
  db.transaction(() => {
    const projection = fleshAndBloodCatalogIdentityProjection;
    const resolved = new Map<string, string>();
    for (const keys of [
      projection.cardsByCanonicalId.keys(),
      projection.cardsBySlug.keys(),
      projection.cardsByPrintingId.keys(),
    ]) {
      for (const id of keys) {
        const canonical = projection.resolvePhysicalCanonicalId(id);
        if (canonical) resolved.set(id, canonical);
      }
    }
    put("index", {
      sets: fabSets,
      physical: fabPhysicalIds,
      resolved,
      ids: new Set(allFleshAndBloodCatalogCards.map((card) => card.canonicalId)),
      structured: new Set(registry.keys()),
      printing: new Map(
        [...projection.cardsByPrintingId].map(([key, card]) => [key, card.canonicalId]),
      ),
      slug: new Map([...projection.cardsBySlug].map(([key, card]) => [key, card.canonicalId])),
      tokens: tokenSlugs(registry),
      dependencies: new Map(
        [...program]
          .filter(([key]) => key.startsWith("token:"))
          .map(([key, card]) => [key.slice(6), card.canonicalId]),
      ),
    } satisfies CatalogIndex);
    put("public", fleshAndBloodPublicCardIdentities);
    put(
      "deck",
      allFleshAndBloodCatalogCards
        .filter((card) => registry.has(card.canonicalId))
        .map(({ canonicalId, slug, name }) => ({ canonicalId, slug, name })),
    );
    for (const card of allFleshAndBloodCatalogCards) put("card:" + card.canonicalId, card);
    for (const [id, card] of registry) put("runtime:" + id, card);
    put("aliases", fabPresentationCatalog.aliases);
    for (const [id, record] of Object.entries(fabPresentationCatalog.records))
      put("art:" + id, record);
  })();
} catch (error) {
  db.close();
  rmSync(staging, { force: true });
  throw error;
}
db.close();
renameSync(staging, output);
