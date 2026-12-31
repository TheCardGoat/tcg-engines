import type { CanonicalCardDefinition } from "../definition.ts";

/** Rell, Magnetic */
export const card: CanonicalCardDefinition = {
  id: "sfd-024-221",
  printings: ["sfd-024-221"],
  behavior: {
    effects: [],
    keywords: { tank: 1 },
    triggers: [
      {
        event: "attack",
        optional: true,
        effects: [
          {
            type: "selectCards",
            key: "equipment",
            from: { hand: "self", kind: "gear", tag: "Equipment", maxEnergy: 2 },
            min: 0,
            max: 1,
          },
          {
            type: "playCard",
            to: { selected: "equipment" },
            ignoreCost: "base",
            afterPlay: { effects: [{ type: "attach", to: "subject", unit: "self" }] },
          },
        ],
      },
    ],
  },
};
