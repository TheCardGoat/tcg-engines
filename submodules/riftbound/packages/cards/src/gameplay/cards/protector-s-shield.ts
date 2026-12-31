import type { CanonicalCardDefinition } from "../definition.ts";

/** Protector's Shield */
export const card: CanonicalCardDefinition = {
  id: "rad-123-167",
  printings: ["rad-123-167"],
  behavior: {
    effects: [],
    keywords: { quickDraw: 1 },
    attachment: { keywords: { tank: 1 } },
    activated: [
      {
        keyword: "equip",
        cost: { energy: 1, power: 0, domains: [] },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
      },
    ],
  },
};
