import type { CanonicalCardDefinition } from "../definition.ts";

/** Hunting Dog */
export const card: CanonicalCardDefinition = {
  id: "rad-119-167",
  printings: ["rad-119-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        deathknell: true,
        effects: [{ type: "token", cardId: "unl-t02", amount: 1, location: "base" }],
      },
    ],
  },
};
