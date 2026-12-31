import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Fiora, Worthy */
export const card: CanonicalCardDefinition = {
  id: "sfd-180-221",
  printings: ["sfd-180-221", "sfd-180a-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "becomeMighty",
        scope: "friendly",
        optional: true,
        cost: { energy: 0, power: 1, domains: ["order"] },
        effects: [{ type: "ready", to: "subject" }],
      },
    ],
  },
};
