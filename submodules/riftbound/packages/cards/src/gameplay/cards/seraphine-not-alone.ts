import type { CanonicalCardDefinition } from "../definition.ts";

/** Seraphine, Not Alone */
export const card: CanonicalCardDefinition = {
  id: "rad-138-167",
  printings: ["rad-138-167", "rad-138a-167", "rad-sp5-005"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        additionalEvents: ["exhaust"],
        effects: [{ type: "token", cardId: "ven-t04", amount: 1, location: "base" }],
      },
    ],
    mightPerUnit: {
      filter: { kind: "unit", relation: "friendly", other: true, exhausted: true },
      amount: 1,
    },
  },
};
