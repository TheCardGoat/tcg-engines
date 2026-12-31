import type { CanonicalCardDefinition } from "../definition.ts";

/** Black Rose Dignitary */
export const card: CanonicalCardDefinition = {
  id: "unl-152-219",
  printings: ["unl-152-219"],
  behavior: {
    effects: [],
    keywords: { assault: 1 },
    triggers: [
      {
        event: "death",
        deathknell: true,
        effects: [{ type: "channel", amount: 1, exhausted: true }],
      },
    ],
  },
};
