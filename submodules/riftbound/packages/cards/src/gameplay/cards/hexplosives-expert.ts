import type { CanonicalCardDefinition } from "../definition.ts";

/** Hexplosives Expert */
export const card: CanonicalCardDefinition = {
  id: "rad-141-167",
  printings: ["rad-141-167", "rad-169-167"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        cost: { energy: 1, power: 1, domains: [] },
        effects: [{ type: "token", cardId: "token:bomb", amount: 1, location: "choose" }],
      },
    ],
  },
};
