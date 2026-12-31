import type { CanonicalCardDefinition } from "../definition.ts";

/** Hunting Blind */
export const card: CanonicalCardDefinition = {
  id: "rad-044-167",
  printings: ["rad-044-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1 },
    unitAura: { here: true, keywords: { shield: 2 } },
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit", relation: "enemy", min: 0, max: 1 }],
        effects: [{ type: "moveToEventLocation", to: { target: 0 } }],
      },
    ],
  },
};
