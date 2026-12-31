import type { CanonicalCardDefinition } from "../definition.ts";

/** Mysterious Chronomancer */
export const card: CanonicalCardDefinition = {
  id: "rad-050-167",
  printings: ["rad-050-167"],
  behavior: {
    effects: [],
    keywords: { disarm: 2 },
    triggers: [{ event: "play", effects: [{ type: "predict", amount: 2 }] }],
  },
};
