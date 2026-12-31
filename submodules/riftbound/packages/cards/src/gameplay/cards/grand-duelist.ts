import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Grand Duelist */
export const card: CanonicalCardDefinition = {
  id: "sfd-205-221",
  printings: ["sfd-205-221", "sfd-251-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "becomeMighty",
        scope: "friendly",
        optional: true,
        exhaust: true,
        effects: [{ type: "channel", amount: 1, exhausted: true }],
      },
    ],
  },
};
