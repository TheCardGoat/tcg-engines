import type { CanonicalCardDefinition } from "../definition.ts";

/** Assembly Rig */
export const card: CanonicalCardDefinition = {
  id: "sfd-019-221",
  printings: ["sfd-019-221"],
  behavior: {
    effects: [],
    activated: [
      {
        cost: { energy: 1, power: 1, domains: ["fury"] },
        exhaust: true,
        cardCosts: [{ type: "recycle", amount: 1, kinds: ["unit"] }],
        effects: [{ type: "token", cardId: "token:mech", amount: 1, location: "base" }],
      },
    ],
  },
};
