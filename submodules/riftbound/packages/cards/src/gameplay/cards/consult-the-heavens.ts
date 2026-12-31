import type { CanonicalCardDefinition } from "../definition.ts";

/** Consult the Heavens */
export const card: CanonicalCardDefinition = {
  id: "rad-025-167",
  printings: ["rad-025-167"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit" }],
    effects: [
      { type: "keyword", keyword: "shield", amount: 2, to: { target: 0 } },
      { type: "predict" },
    ],
  },
};
