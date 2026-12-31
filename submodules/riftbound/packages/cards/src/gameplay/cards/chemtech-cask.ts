import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, gold } from "../spiritforged-helpers.ts";

/** Chemtech Cask */
export const card: CanonicalCardDefinition = {
  id: "sfd-063-221",
  printings: ["sfd-063-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "spell" },
        condition: "opponentsTurn",
        optional: true,
        exhaust: true,
        effects: [gold()],
      },
    ],
  },
};
