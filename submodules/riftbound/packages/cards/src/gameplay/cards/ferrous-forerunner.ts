import type { CanonicalCardDefinition } from "../definition.ts";

/** Ferrous Forerunner */
export const card: CanonicalCardDefinition = {
  id: "sfd-021-221",
  printings: ["sfd-021-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        deathknell: true,
        effects: [{ type: "token", cardId: "token:mech", amount: 2, location: "base" }],
      },
    ],
  },
};
