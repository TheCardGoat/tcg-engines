import type { CanonicalCardDefinition } from "../definition.ts";

/** Blade of the Exile */
export const card: CanonicalCardDefinition = {
  id: "rad-150-167",
  printings: ["rad-150-167"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "equip",
        cost: { energy: 0, power: 1, domains: [] },
        alternativeCosts: [
          {
            cost: { energy: 0, power: 0, domains: [] },
            cardCosts: [{ type: "exhaust", amount: 1, kinds: ["unit"] }],
          },
        ],
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
      },
    ],
    attachment: { keywords: { ganking: 1 } },
  },
};
