import type { CanonicalCardDefinition } from "../definition.ts";

/** Durand Memorial */
export const card: CanonicalCardDefinition = {
  id: "rad-161-167",
  printings: ["rad-161-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "defend",
        targets: [{ kind: "unit", relation: "friendly", here: true }],
        effects: [
          { type: "keyword", keyword: "tank", amount: 1, duration: "combat", to: { target: 0 } },
        ],
      },
    ],
  },
};
