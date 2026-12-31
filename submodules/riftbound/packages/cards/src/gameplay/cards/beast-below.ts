import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Beast Below */
export const card: CanonicalCardDefinition = {
  id: "sfd-132-221",
  printings: ["sfd-132-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [
          { ...friendly, other: true },
          { kind: "unit", relation: "enemy" },
        ],
        effects: [
          { type: "return", to: { target: 0 } },
          { type: "return", to: { target: 1 } },
        ],
      },
    ],
  },
};
