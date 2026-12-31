import type { CanonicalCardDefinition } from "../definition.ts";

/** Profiteer */
export const card: CanonicalCardDefinition = {
  id: "ven-082-166",
  printings: ["ven-082-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        optional: true,
        cardCosts: [{ type: "disempower", amount: 1 }],
        targets: [
          { kind: "permanent", oneOf: [{ kind: "legend" }, { kind: "unit" }, { kind: "gear" }] },
        ],
        effects: [{ type: "empower", to: { target: 0 } }],
      },
    ],
  },
};
