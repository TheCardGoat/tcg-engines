import type { CanonicalCardDefinition } from "../definition.ts";

/** Nasus, Guardian of Knowledge */
export const card: CanonicalCardDefinition = {
  id: "ven-063-166",
  printings: ["ven-063-166", "ven-063a-166", "ven-178-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        scope: "enemy",
        subject: { kind: "unit", here: true },
        oncePerTurn: true,
        effects: [{ type: "channel", amount: 1, exhausted: true }],
      },
    ],
  },
};
