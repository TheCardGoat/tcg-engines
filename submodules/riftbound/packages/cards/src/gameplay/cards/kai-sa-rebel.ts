import type { CanonicalCardDefinition } from "../definition.ts";

/** Kai'Sa, Rebel */
export const card: CanonicalCardDefinition = {
  id: "rad-063-167",
  printings: ["rad-063-167", "rad-sp4-005"],
  behavior: {
    effects: [],
    keywords: { disarm: 1 },
    grantSpellReaction: { condition: "sourceInShowdown" },
  },
};
