import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Bubble Bot */
export const card: CanonicalCardDefinition = {
  id: "sfd-062-221",
  printings: ["sfd-062-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ ...friendly, tag: "Mech", other: true }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
  },
};
