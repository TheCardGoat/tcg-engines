import type { CanonicalCardDefinition } from "../definition.ts";

/** Last Caress */
export const card: CanonicalCardDefinition = {
  id: "rad-154-167",
  printings: ["rad-154-167"],
  behavior: {
    timing: "reaction",
    effects: [
      {
        type: "nextUnit",
        energyDiscount: 0,
        powerDiscount: 0,
        anyBattlefield: true,
        trigger: { event: "play", effects: [{ type: "buff", to: "self" }] },
      },
    ],
  },
};
