import type { CanonicalCardDefinition } from "../definition.ts";

/** Portable Portal */
export const card: CanonicalCardDefinition = {
  id: "rad-087-167",
  printings: ["rad-087-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1 },
    unitAura: { here: true, keywords: { ganking: 1 } },
    triggers: [
      {
        event: "play",
        optional: true,
        cost: { energy: 0, power: 1, domains: ["body"] },
        targets: [{ kind: "unit", here: true }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
  },
};
