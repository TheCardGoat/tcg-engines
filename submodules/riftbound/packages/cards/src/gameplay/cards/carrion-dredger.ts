import type { CanonicalCardDefinition } from "../definition.ts";

/** Carrion Dredger */
export const card: CanonicalCardDefinition = {
  id: "unl-153-219",
  printings: ["unl-153-219"],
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
