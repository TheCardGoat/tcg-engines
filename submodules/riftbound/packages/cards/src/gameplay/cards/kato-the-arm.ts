import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Kato the Arm */
export const card: CanonicalCardDefinition = {
  id: "sfd-112-221",
  printings: ["sfd-112-221"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    triggers: [
      {
        event: "move",
        condition: "moveBattlefield",
        targets: [{ ...friendly, other: true }],
        effects: [{ type: "grantMightAndKeywords", from: "self", to: { target: 0 } }],
      },
    ],
  },
};
