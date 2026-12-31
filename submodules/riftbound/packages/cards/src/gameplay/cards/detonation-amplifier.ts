import type { CanonicalCardDefinition } from "../definition.ts";

/** Detonation Amplifier */
export const card: CanonicalCardDefinition = {
  id: "rad-017-167",
  printings: ["rad-017-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1 },
    extraDeathknellHere: true,
    triggers: [
      {
        event: "play",
        optional: true,
        cardCosts: [{ type: "kill", amount: 1, kinds: ["unit", "gear"], other: true }],
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
