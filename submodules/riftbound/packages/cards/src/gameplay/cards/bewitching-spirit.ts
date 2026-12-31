import type { CanonicalCardDefinition } from "../definition.ts";

/** Bewitching Spirit */
export const card: CanonicalCardDefinition = {
  id: "unl-121-219",
  printings: ["unl-121-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "player" }],
        effects: [{ type: "discard", amount: 1, player: { target: 0 } }],
      },
    ],
  },
};
