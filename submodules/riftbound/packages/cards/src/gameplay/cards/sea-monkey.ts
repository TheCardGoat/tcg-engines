import type { CanonicalCardDefinition } from "../definition.ts";

/** Sea Monkey */
export const card: CanonicalCardDefinition = {
  id: "sfd-098-221",
  printings: ["sfd-098-221"],
  behavior: {
    effects: [],
    additionalCost: { energy: 1 },
    triggers: [
      { event: "play", requiresAdditionalCost: true, effects: [{ type: "buff", to: "self" }] },
    ],
  },
};
