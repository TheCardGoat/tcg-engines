import type { CanonicalCardDefinition } from "../definition.ts";

/** Threshold of the Gray */
export const card: CanonicalCardDefinition = {
  id: "ven-166-166",
  printings: ["ven-166-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "combatStart",
        effects: [
          { type: "add", energy: 1 },
          { type: "add", energy: 1, player: "opponent" },
        ],
      },
    ],
  },
};
