import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, gold } from "../spiritforged-helpers.ts";

/** Black Market Broker */
export const card: CanonicalCardDefinition = {
  id: "sfd-121-221",
  printings: ["sfd-121-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { fromHidden: true, card: true },
        effects: [gold()],
      },
    ],
  },
};
