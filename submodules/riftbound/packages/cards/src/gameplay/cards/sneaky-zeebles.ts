import type { CanonicalCardDefinition } from "../definition.ts";

/** Sneaky Zeebles */
export const card: CanonicalCardDefinition = {
  id: "rad-076-167",
  printings: ["rad-076-167"],
  behavior: {
    effects: [],
    triggers: [{ event: "conquer", effects: [{ type: "add", power: "universal" }] }],
  },
};
