import type { CanonicalCardDefinition } from "../definition.ts";

/** Herald of the Arcane */
export const card: CanonicalCardDefinition = {
  id: "ogn-265-298",
  printings: ["ogn-265-298", "ogn-308-298", "ogn-308-star-298"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "token", cardId: "ogn-271-298", amount: 1, location: "choose" }],
      },
    ],
  },
};
