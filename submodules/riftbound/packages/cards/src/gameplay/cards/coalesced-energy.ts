import type { CanonicalCardDefinition } from "../definition.ts";

/** Coalesced Energy */
export const card: CanonicalCardDefinition = {
  id: "rad-016-167",
  printings: ["rad-016-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "end",
        effects: [
          { type: "recycleCards", to: { all: { kind: "rune", relation: "friendly" } } },
          { type: "channel", amount: 4, exhausted: true },
        ],
      },
    ],
  },
};
