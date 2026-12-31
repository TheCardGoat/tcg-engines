import type { AcCardDefinition } from "@tcg/alpha-clash-types";
/** 205.1-205.2a: use printed character names, including generic suffix types. */
export function matchesCharacterName(definition: AcCardDefinition, requested: string): boolean {
  if (
    (definition.cardType !== "clash" && definition.cardType !== "contender") ||
    !definition.characterName
  )
    return false;
  const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
  const name = normalize(definition.characterName);
  const requirement = normalize(requested);
  if (name === requirement || name.split("/").some((part) => part.trim() === requirement))
    return true;
  const [character, ...suffixes] = name.split(/\s+[-–—]\s+/);
  if (suffixes.length && character === requirement) return true;
  const genericTypes = new Set(["boss", "elite", "guard", "minion"]);
  const requiredTypes = requirement.split(" ");
  const availableTypes = (suffixes.length ? suffixes.join(" ") : name).split(" ");
  return requiredTypes.every((type) => genericTypes.has(type) && availableTypes.includes(type));
}
