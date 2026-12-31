import type { CanonicalCardDefinition } from "../definition.ts";

/** Supernova */
export const card: CanonicalCardDefinition = {
  id: "rad-059-167",
  printings: ["rad-059-167"],
  behavior: {
    targets: [{ kind: "unit" }],
    effects: [
      { type: "damage", amount: 10, to: { target: 0 } },
      { type: "draw", amount: 2 },
    ],
  },
};
