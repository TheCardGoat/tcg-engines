import type { CanonicalCardDefinition } from "../definition.ts";

/** Stoic Ferryman */
export const card: CanonicalCardDefinition = {
  id: "rad-031-167",
  printings: ["rad-031-167"],
  behavior: {
    effects: [],
    keywords: { shield: 3 },
    triggers: [
      {
        event: "play",
        condition: "sourceAtBattlefield",
        targets: [{ kind: "unit", relation: "friendly", here: true, other: true, min: 0, max: 1 }],
        effects: [{ type: "moveToBase", to: { target: 0 }, player: "self" }],
      },
    ],
  },
};
