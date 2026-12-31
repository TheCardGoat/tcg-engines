import type { CanonicalCardDefinition } from "../definition.ts";

/** Forgotten Library */
export const card: CanonicalCardDefinition = {
  id: "unl-211-219",
  printings: ["unl-211-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "spell" },
        minimumSpellEnergySpent: 4,
        condition: "controlledBattlefield",
        effects: [{ type: "predict" }],
      },
    ],
  },
};
