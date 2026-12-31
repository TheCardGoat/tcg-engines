import {
  type GrandArchiveAbilityDefinition,
  type GrandArchiveModeEffect,
  scopeGrandArchiveTargets,
} from "@tcg/grand-archive-types";

export function scopeResolutionTargets(
  abilities: readonly GrandArchiveAbilityDefinition[],
): readonly GrandArchiveAbilityDefinition[] {
  const resolutions = abilities.filter((ability) => ability.kind === "card-resolution");
  const scoped = scopeGrandArchiveTargets(resolutions);
  let index = 0;
  return abilities.map((ability) => {
    if (ability.kind !== "card-resolution") return ability;
    return (
      scoped[index++] ?? {
        id: ability.id,
        kind: "unparsed",
        text: ability.text,
        unparsedSegments: [ability.text],
      }
    );
  });
}

/** Selected modes share the activation's target namespace, just like paragraphs. */
export function scopeModeTargets(
  modes: readonly GrandArchiveModeEffect[],
): readonly GrandArchiveModeEffect[] | null {
  const result: GrandArchiveModeEffect[] = [];
  for (const mode of scopeGrandArchiveTargets(modes)) {
    if (!mode) return null;
    result.push(mode);
  }
  return result;
}
