import type { CanonicalCardDefinition } from "../definition.ts";

/** Starry-Eyed Songstress */
export const card: CanonicalCardDefinition = {
  id: "rad-151-167",
  printings: ["rad-151-167", "rad-174-167"],
  behavior: {
    effects: [],
    optionalPlayDiscount: {
      kind: "spell",
      energy: 2,
      power: 0,
      oncePerTurn: false,
      exhaust: true,
      exhaustUnits: 3,
    },
  },
};
