import type { CanonicalCardDefinition } from "../definition.ts";

/** Revna the Lorekeeper */
export const card: CanonicalCardDefinition = {
  id: "unl-005-219",
  printings: ["unl-005-219"],
  behavior: {
    effects: [],
    keywords: { ganking: 1 },
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "spell" },
        minimumSpellEnergySpent: 4,
        effects: [{ type: "ready", to: "self" }],
      },
    ],
  },
};
