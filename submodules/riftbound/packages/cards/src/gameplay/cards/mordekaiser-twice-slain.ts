import type { CanonicalCardDefinition } from "../definition.ts";

/** Mordekaiser, Twice Slain */
export const card: CanonicalCardDefinition = {
  id: "rad-020-167",
  printings: ["rad-020-167", "rad-020a-167"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1, assault: 3 },
    deathReplacement: { type: "sacrificeUnitRecall", oncePerTurn: true },
  },
};
