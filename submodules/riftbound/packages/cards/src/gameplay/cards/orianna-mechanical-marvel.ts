import type { CanonicalCardDefinition } from "../definition.ts";

/** Orianna, Mechanical Marvel */
export const card: CanonicalCardDefinition = {
  id: "rad-068-167",
  printings: ["rad-068-167", "rad-068a-167"],
  behavior: {
    effects: [],
    optionalPlayDiscount: { kind: "gear", energy: 1, power: 1, condition: "sourceAtBattlefield" },
  },
};
