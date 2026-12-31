import type { CanonicalCardDefinition } from "../definition.ts";

/** K'Sante, Courageous */
export const card: CanonicalCardDefinition = {
  id: "rad-086-167",
  printings: ["rad-086-167", "rad-086a-167", "rad-178-167"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1, shield: 2 },
    triggers: [{ event: "hold", effects: [{ type: "channel", amount: 1 }] }],
  },
};
