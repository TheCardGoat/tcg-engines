import type { CanonicalCardDefinition } from "../definition.ts";

/** Ekko, Ingenious */
export const card: CanonicalCardDefinition = {
  id: "rad-061-167",
  printings: ["rad-061-167", "rad-061a-167"],
  behavior: {
    effects: [],
    keywords: { ganking: 1 },
    cardCosts: [{ type: "return", amount: 1, kinds: ["unit"] }],
  },
};
