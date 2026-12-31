import type { CanonicalCardDefinition } from "../definition.ts";

/** Ziggs, Explosive */
export const card: CanonicalCardDefinition = {
  id: "rad-112-167",
  printings: ["rad-112-167", "rad-112a-167"],
  behavior: {
    effects: [],
    activated: [
      {
        cost: { energy: 1, power: 0, domains: [] },
        exhaust: true,
        effects: [{ type: "token", cardId: "token:bomb", amount: 1, location: "choose" }],
      },
    ],
    triggers: [
      {
        event: "defend",
        optional: true,
        cardCosts: [{ type: "kill", kinds: ["gear"], amount: 1 }],
        effects: [{ type: "modify", to: "self", amount: 2 }],
      },
    ],
  },
};
