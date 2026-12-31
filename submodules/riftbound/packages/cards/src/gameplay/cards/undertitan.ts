import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Undertitan */
export const card: CanonicalCardDefinition = {
  id: "sfd-175-221",
  printings: ["sfd-175-221"],
  behavior: {
    effects: [],
    revealedFromDeckEnergy: 2,
    triggers: [
      {
        event: "play",
        effects: [
          {
            type: "modify",
            to: { all: { kind: "unit", relation: "friendly", other: true } },
            amount: 2,
          },
        ],
      },
    ],
  },
};
