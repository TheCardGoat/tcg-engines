import type { CanonicalCardDefinition } from "../definition.ts";

/** Neeko, Blending In */
export const card: CanonicalCardDefinition = {
  id: "rad-167-167",
  printings: ["rad-167-167"],
  behavior: {
    effects: [],
    additionalLegendChoices: 3,
    triggers: [{ event: "play", effects: [{ type: "addChosenLegend" }] }],
  },
};
