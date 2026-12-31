import type { UnitFilter } from "@tcg/riftbound-types";

/** Core 491.8.c/e. A teammate's permanents are friendly, but have a different controller. */
export function matchesControllerRelation(
  relation: UnitFilter["relation"],
  sameController: boolean,
  teammate = false,
): boolean {
  switch (relation) {
    case "self":
      return sameController;
    case "friendly":
      return sameController || teammate;
    case "enemy":
      return !sameController && !teammate;
    default:
      return true;
  }
}
