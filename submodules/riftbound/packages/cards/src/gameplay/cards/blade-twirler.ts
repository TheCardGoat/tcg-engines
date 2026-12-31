import type { CanonicalCardDefinition } from "../definition.ts";

/** Blade Twirler */
export const card: CanonicalCardDefinition = {
  id: "ven-002-166",
  printings: ["ven-002-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        condition: "firstMove",
        targets: [{ kind: "player" }],
        effects: [{ type: "burn", amount: 1, player: { target: 0 } }],
      },
    ],
  },
};
