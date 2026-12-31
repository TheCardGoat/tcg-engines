import type { CanonicalCardDefinition } from "../definition.ts";

/** Nazuman Ntofo */
export const card: CanonicalCardDefinition = {
  id: "rad-071-167",
  printings: ["rad-071-167"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "equip",
        cost: { energy: 1, power: 0, domains: [] },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
      },
    ],
    attachment: { keywords: { shield: 2 } },
  },
};
