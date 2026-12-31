import type { CanonicalCardDefinition } from "../definition.ts";

/** Heimerdinger, Academy Instructor */
export const card: CanonicalCardDefinition = {
  id: "rad-132-167",
  printings: ["rad-132-167"],
  behavior: {
    effects: [],
    unitTokenReplacement: { cardId: "token:mech", condition: "sourceAtBattlefield" },
  },
};
