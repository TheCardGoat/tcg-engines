import type { CanonicalCardDefinition } from "../definition.ts";

/** Ravenbloom Prefect */
export const card: CanonicalCardDefinition = {
  id: "ven-102-166",
  printings: ["ven-102-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "enemy",
        subject: { kind: "gear" },
        optional: true,
        cardCosts: [{ type: "banish", amount: 1, self: true }],
        effects: [{ type: "banish", to: "subject" }],
      },
    ],
  },
};
