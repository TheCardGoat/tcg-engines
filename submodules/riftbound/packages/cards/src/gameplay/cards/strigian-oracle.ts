import type { CanonicalCardDefinition } from "../definition.ts";

/** Strigian Oracle */
export const card: CanonicalCardDefinition = {
  id: "rad-053-167",
  printings: ["rad-053-167"],
  behavior: {
    effects: [],
    triggers: [{ event: "exhaust", effects: [{ type: "predict" }] }],
  },
};
