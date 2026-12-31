import type { CanonicalCardDefinition } from "../definition.ts";

/** Ziggs, Short-Fused */
export const card: CanonicalCardDefinition = {
  id: "rad-023-167",
  printings: ["rad-023-167", "rad-023a-167"],
  behavior: {
    effects: [],
    friendlyGearAbilityBonusDamage: 1,
    triggers: [
      {
        event: "play",
        effects: [{ type: "token", cardId: "token:bomb", amount: 1, location: "choose" }],
      },
    ],
  },
};
