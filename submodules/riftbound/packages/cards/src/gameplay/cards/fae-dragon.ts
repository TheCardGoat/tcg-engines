import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, gold } from "../spiritforged-helpers.ts";

/** Fae Dragon */
export const card: CanonicalCardDefinition = {
  id: "sfd-101-221",
  printings: ["sfd-101-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ ...friendly, min: 0, max: 4 }],
        effects: [{ type: "buff", to: { target: 0 } }],
      },
      { event: "spendBuff", scope: "friendly", effects: [gold()] },
    ],
  },
};
