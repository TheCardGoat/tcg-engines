import type { CanonicalCardDefinition } from "../definition.ts";

/** Ki Burst */
export const card: CanonicalCardDefinition = {
  id: "rad-028-167",
  printings: ["rad-028-167"],
  behavior: {
    timing: "action",
    cardCosts: [{ type: "exhaust", amount: 1, kinds: ["unit"] }],
    targets: [{ kind: "unit" }],
    effects: [{ type: "stun", to: { target: 0 } }],
  },
};
