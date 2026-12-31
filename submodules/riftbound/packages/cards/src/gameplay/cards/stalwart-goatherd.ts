import type { CanonicalCardDefinition } from "../definition.ts";

/** Stalwart Goatherd */
export const card: CanonicalCardDefinition = {
  id: "rad-083-167",
  printings: ["rad-083-167"],
  behavior: {
    effects: [],
    keywords: { shield: 2 },
    triggers: [
      {
        event: "play",
        optional: true,
        targets: [{ kind: "gear", maxEnergy: 4 }],
        effects: [{ type: "kill", to: { target: 0 } }],
      },
    ],
  },
};
