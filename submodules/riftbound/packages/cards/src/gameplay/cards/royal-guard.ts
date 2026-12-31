import type { CanonicalCardDefinition } from "../definition.ts";

/** Royal Guard */
export const card: CanonicalCardDefinition = {
  id: "sfd-157-221",
  printings: ["sfd-157-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [{ type: "token", cardId: "token:sand-soldier", amount: 1, location: "here" }],
      },
    ],
  },
};
