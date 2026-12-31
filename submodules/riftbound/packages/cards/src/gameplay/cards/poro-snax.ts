import type { CanonicalCardDefinition } from "../definition.ts";

/** Poro Snax */
export const card: CanonicalCardDefinition = {
  id: "sfd-046-221",
  printings: ["sfd-046-221"],
  behavior: {
    effects: [],
    triggers: [{ event: "play", effects: [{ type: "draw", amount: 1 }] }],
    activated: [
      {
        cost: { energy: 1, power: 1, domains: ["calm"] },
        exhaust: true,
        cardCosts: [{ type: "kill", amount: 1, self: true }],
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
