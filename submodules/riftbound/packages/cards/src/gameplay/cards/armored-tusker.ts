import type { CanonicalCardDefinition } from "../definition.ts";

/** Armored Tusker */
export const card: CanonicalCardDefinition = {
  id: "rad-078-167",
  printings: ["rad-078-167"],
  behavior: {
    effects: [],
    keywords: { shield: 3, tank: 1 },
    triggers: [
      {
        event: "move",
        optional: true,
        targets: [{ kind: "unit", battlefield: true }],
        effects: [{ type: "damage", to: { target: 0 }, amount: { keyword: "shield", of: "self" } }],
      },
    ],
  },
};
