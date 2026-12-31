import { readFileSync } from "node:fs";
import type { GrandArchiveCardDefinition } from "@tcg/grand-archive-types";

/** The Index also contains subtypes introduced after the current glossary.
 * Conversely a legal filter may name a glossary subtype with no printings. */
export function grandArchiveSubtypeVocabulary(
  cards: readonly GrandArchiveCardDefinition[],
): ReadonlySet<string> {
  const rules = readFileSync(
    new URL(
      "../../../.agents/skills/grand-archive-rules/references/grand-archive-comprehensive-rules/glossary/type-list.md",
      import.meta.url,
    ),
    "utf8",
  );
  const section = rules.split(/^#{1,6}\s+Subtypes\s*$/imu)[1]?.split(/^#{1,6}\s/mu)[0];
  if (!section?.trim()) throw new Error("Missing Subtypes in the Grand Archive type list");
  const names = new Set<string>();
  for (const line of section.split("\n")) {
    if (!/^\s*[*-]\s/u.test(line)) continue;
    for (const entry of line.replace(/^\s*[*-]\s+(?:[^:]+:\s*)?/u, "").split(",")) {
      const name = entry.trim().replace(/\.$/u, "").toUpperCase();
      if (name) names.add(name);
    }
  }
  for (const card of cards) {
    for (const face of [card, ...card.relatedFaces]) {
      for (const name of [...face.classes, ...face.subtypes]) names.add(name.toUpperCase());
    }
  }
  return names;
}

/** Check nested conditions, payments and granted abilities as well as targets. */
export function assertGrandArchiveSubtypeFilters(
  slug: string,
  value: unknown,
  known: ReadonlySet<string>,
): void {
  if (!value || typeof value !== "object") return;
  if (
    "kind" in value &&
    value.kind === "subtype" &&
    "oneOf" in value &&
    Array.isArray(value.oneOf)
  ) {
    for (const name of value.oneOf) {
      if (typeof name !== "string" || !known.has(name)) {
        throw new Error(
          `${slug} refers to an unknown subtype in an ability filter: ${String(name)}. Check the printed element, state, supertype, name and current rules glossary.`,
        );
      }
    }
  }
  for (const child of Object.values(value)) assertGrandArchiveSubtypeFilters(slug, child, known);
}
