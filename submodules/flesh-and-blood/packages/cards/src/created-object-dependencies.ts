import type { FleshAndBloodCard } from "@tcg/flesh-and-blood-types";
import { getFleshAndBloodCard } from "./catalog.ts";

import {
  normalizedCreatedObjectSlug,
  closeCreatedObjectDependencies as closeProgram,
} from "./match-program.ts";
export { collectCreatedObjectSlugs } from "./match-program.ts";

export function tokenSlugs(structuredCards: ReadonlyMap<string, FleshAndBloodCard>) {
  const pending = new Set<string>();
  for (const card of structuredCards.values()) {
    if (card.base.typeBox.types.includes("Token")) {
      pending.add(card.slug);
      if (card.layout.kind === "twin") {
        pending.add(normalizedCreatedObjectSlug(card.layout.front.name));
        pending.add(normalizedCreatedObjectSlug(card.layout.back.name));
      }
    }
  }
  return pending;
}

/** Close authored dependencies transitively. Visiting canonical ids also terminates cycles. */
export function closeCreatedObjectDependencies(
  initial: ReadonlyMap<string, FleshAndBloodCard>,
  structuredCards: ReadonlyMap<string, FleshAndBloodCard>,
): ReadonlyMap<string, FleshAndBloodCard> {
  return closeProgram(initial, tokenSlugs(structuredCards), (slug) =>
    resolveStructuredCreatedObject(slug, structuredCards),
  );
}

/** Resolve one authored created-object dependency or fail while closing the match program. */
export function resolveStructuredCreatedObject(
  slug: string,
  structuredCards: ReadonlyMap<string, FleshAndBloodCard>,
): FleshAndBloodCard {
  const exact = getFleshAndBloodCard(slug);
  if (exact) {
    const structured = structuredCards.get(exact.canonicalId);
    if (structured) return structured;
    throw new Error(
      `FAB created-object dependency "${slug}" resolves to catalog card ${exact.canonicalId}, but it has no authored structured definition.`,
    );
  }

  const candidates = [...structuredCards.values()].filter(
    (card) =>
      card.slug?.replace(/-(?:red|yellow|blue)$/i, "") === slug ||
      (card.layout.kind === "twin" &&
        [card.layout.front.name, card.layout.back.name].some(
          (name) => normalizedCreatedObjectSlug(name) === slug,
        )),
  );
  if (candidates.length === 1) return candidates[0]!;
  if (candidates.length === 0) {
    throw new Error(`FAB created-object dependency "${slug}" cannot be resolved.`);
  }
  const identities = candidates
    .map((card) => `${card.slug ?? "<no-slug>"} (${card.canonicalId})`)
    .sort((left, right) => left.localeCompare(right));
  throw new Error(
    `FAB created-object dependency "${slug}" is ambiguous: ${identities.join(", ")}.`,
  );
}
