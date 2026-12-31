import type { CanonicalCardDefinition } from "../definition.ts";

/** Avalanche */
export const card: CanonicalCardDefinition = {
  id: "rad-079-167",
  printings: ["rad-079-167"],
  behavior: {
    effects: [{ type: "damage", amount: 3, to: { all: { kind: "unit", base: true } } }],
  },
};
