import type { CanonicalCardDefinition } from "../definition.ts";

/** Frisky Hunter */
export const card: CanonicalCardDefinition = {
  id: "unl-033-219",
  printings: ["unl-033-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [{ type: "token", cardId: "unl-t02", amount: 1, location: "here" }],
      },
    ],
  },
};
