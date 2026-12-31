import type { CanonicalCardDefinition } from "../definition.ts";

/** Mordekaiser, Dominating */
export const card: CanonicalCardDefinition = {
  id: "rad-137-167",
  printings: ["rad-137-167", "rad-137a-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        additionalEvents: ["attack"],
        optional: true,
        cardCosts: [{ type: "discard", amount: 1 }],
        targets: [{ oneOf: [{ kind: "unit" }, { kind: "gear" }] }],
        effects: [{ type: "kill", to: { target: 0 } }],
      },
    ],
  },
};
