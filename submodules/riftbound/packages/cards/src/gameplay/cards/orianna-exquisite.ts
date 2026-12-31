import type { CanonicalCardDefinition } from "../definition.ts";

/** Orianna, Exquisite */
export const card: CanonicalCardDefinition = {
  id: "rad-042-167",
  printings: ["rad-042-167", "rad-042a-167"],
  behavior: {
    effects: [],
    keywords: { shield: 1 },
    combatDamageCondition: { controlledCount: { kind: "gear", here: true, minimum: 1 } },
  },
};
