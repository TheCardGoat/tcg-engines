import type { CanonicalCardDefinition } from "../definition.ts";

/** Sanctum Conservator */
export const card: CanonicalCardDefinition = {
  id: "rad-030-167",
  printings: ["rad-030-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { card: true, minEnergy: 7 },
        effects: [{ type: "ready", to: "self" }],
      },
    ],
  },
};
