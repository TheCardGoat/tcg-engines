import type { CanonicalCardDefinition } from "../definition.ts";

/** Ephemeral Ward */
export const card: CanonicalCardDefinition = {
  id: "rad-039-167",
  printings: ["rad-039-167"],
  behavior: {
    effects: [],
    unitAura: { might: 2 },
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "unit" },
        effects: [{ type: "kill", to: "self" }],
      },
    ],
  },
};
