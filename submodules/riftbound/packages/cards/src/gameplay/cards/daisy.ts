import type { CanonicalCardDefinition } from "../definition.ts";

/** Daisy! */
export const card: CanonicalCardDefinition = {
  id: "unl-196-219",
  printings: ["unl-196-219"],
  behavior: {
    effects: [],
    entersReady: true,
    conditionalEnergyDiscounts: ["Bird", "Cat", "Dog", "Poro"].map((tag) => ({
      condition: { controlledCount: { kind: "unit", minimum: 1, tag } },
      amount: 1,
    })),
    triggers: [
      {
        event: "attack",
        condition: {
          all: ["Bird", "Cat", "Dog", "Poro"].map((tag) => ({
            controlledCount: { kind: "unit", minimum: 1, tag },
          })),
        },
        targets: [{ kind: "unit", relation: "enemy", here: true }],
        effects: [{ type: "stun", to: { target: 0 } }],
      },
    ],
  },
};
