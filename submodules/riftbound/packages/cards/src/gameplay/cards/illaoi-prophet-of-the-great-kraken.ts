import type { CanonicalCardDefinition } from "../definition.ts";

/** Illaoi, Prophet of the Great Kraken */
export const card: CanonicalCardDefinition = {
  id: "ven-109-166",
  printings: ["ven-109-166", "ven-182-166"],
  behavior: {
    effects: [],
    mightPerFriendlyTokenUnit: 1,
    triggers: [
      {
        event: "play",
        additionalEvents: ["conquer", "hold"],
        effects: [{ type: "token", cardId: "token:tentacle", amount: 1, location: "base" }],
      },
    ],
  },
};
