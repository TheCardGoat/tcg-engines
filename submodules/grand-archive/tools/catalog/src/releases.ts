import type { GrandArchiveCatalog } from "@tcg/grand-archive-types";
import { readdir } from "node:fs/promises";
import path from "node:path";
import {
  GrandArchiveCatalogError,
  changedIndexRules,
  readGrandArchiveSnapshot,
  normalizeGrandArchiveSnapshot,
} from "./index.ts";

async function latest(directory: string): Promise<string | undefined> {
  const name = (await readdir(directory))
    .filter((name) => /^gatcg-index-.+\.json\.gz$/u.test(name))
    .sort()
    .at(-1);
  return name && path.join(directory, name);
}

export async function readReleaseInputs(root: string, preview?: string) {
  const directory = path.join(root, "tools/catalog");
  const released = await latest(path.join(directory, "snapshots"));
  if (!released) throw new GrandArchiveCatalogError("No released Grand Archive snapshot.");
  const reviewed = (await latest(path.join(directory, "candidates"))) ?? released;
  const approved = await readGrandArchiveSnapshot(released);
  const current = released === reviewed ? approved : await readGrandArchiveSnapshot(reviewed);
  const proposed = preview ? await readGrandArchiveSnapshot(preview) : current;
  const base = normalizeGrandArchiveSnapshot(approved);
  const candidate = proposed === approved ? base : normalizeGrandArchiveSnapshot(proposed);
  const rulings = preview
    ? {
        previousSha256: current.sha256,
        candidateSha256: proposed.sha256,
        changed: changedIndexRules(current.payload, proposed.payload),
      }
    : undefined;
  return { base, candidate, rulings };
}

/**
 * Artwork is pinned to a complete Index release. Rules and legality may change
 * sooner. Retain every released printing, bind both sources, and reject drift
 * instead of silently substituting art or removing an identity from play.
 */
export function applyIndexErrata(
  base: GrandArchiveCatalog,
  candidate: GrandArchiveCatalog,
): GrandArchiveCatalog {
  if (!candidate.provenance || !base.provenance)
    throw new GrandArchiveCatalogError("Both Index snapshots need provenance.");
  if (
    ![base.provenance.fetchedAt, candidate.provenance.fetchedAt].every((value) =>
      Number.isFinite(Date.parse(value)),
    )
  )
    throw new GrandArchiveCatalogError("Invalid Index timestamp.");
  if (candidate.provenance.sha256 === base.provenance.sha256) return base;
  if (Date.parse(candidate.provenance.fetchedAt) < Date.parse(base.provenance.fetchedAt))
    throw new GrandArchiveCatalogError(
      "Candidate predates the released Index. Retire the older candidate first.",
    );
  const cards = new Map(candidate.cards.map((card) => [card.canonicalId, card]));
  return {
    ...base,
    rulesProvenance: candidate.provenance,
    cards: base.cards.map((released) => {
      const current = cards.get(released.canonicalId);
      if (
        !current ||
        current.slug !== released.slug ||
        current.relatedFaces.map((face) => face.canonicalId).join(",") !==
          released.relatedFaces.map((face) => face.canonicalId).join(",")
      )
        throw new GrandArchiveCatalogError(
          `Index identity changed: ${released.slug}. Review before importing.`,
        );
      const editions = new Map(current.printings.map((edition) => [edition.id, edition]));
      for (const printing of released.printings) {
        const proposed = editions.get(printing.id);
        if (
          !proposed ||
          proposed.imageUrl !== printing.imageUrl ||
          proposed.artId !== printing.artId ||
          proposed.configuration !== printing.configuration ||
          proposed.orientation !== printing.orientation
        )
          throw new GrandArchiveCatalogError(
            `Released art changed: ${released.slug}/${printing.id}. Stage matching assets first.`,
          );
      }
      return { ...current, printings: released.printings };
    }),
  };
}
