import type { CanonicalCardDefinition } from "../definition.ts";

/** Raucous Anthem */
export const card: CanonicalCardDefinition = {
  id: "rad-134-167",
  printings: ["rad-134-167"],
  behavior: {
    effects: [
      { type: "ready", to: { all: { kind: "unit", relation: "friendly" } } },
      { type: "modify", amount: 3, to: { all: { kind: "unit", relation: "friendly" } } },
    ],
  },
};
