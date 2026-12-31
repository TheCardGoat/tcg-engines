import type { CanonicalCardDefinition } from "../definition.ts";

/** Disposal Expert */
export const card: CanonicalCardDefinition = {
  id: "rad-093-167",
  printings: ["rad-093-167"],
  behavior: {
    effects: [],
    entersReadyIf: { controlledCount: { kind: "unit", other: true, minimum: 0, maximum: 0 } },
    keywords: { disarm: 2 },
  },
};
