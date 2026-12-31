import type { CanonicalCardDefinition } from "../definition.ts";

/** Temporal Breach */
export const card: CanonicalCardDefinition = {
  id: "ven-066-166",
  printings: ["ven-066-166"],
  behavior: {
    effects: [
      {
        type: "playCard",
        to: { target: 0 },
        banishFirst: true,
        controller: "owner",
        location: "original",
        ignoreCost: "base",
      },
    ],
    targets: [{ kind: "unit" }],
    keywords: { hidden: 1 },
  },
};
