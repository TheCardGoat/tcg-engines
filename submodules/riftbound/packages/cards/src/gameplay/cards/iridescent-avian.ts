import type { CanonicalCardDefinition } from "../definition.ts";

/** Iridescent Avian */
export const card: CanonicalCardDefinition = {
  id: "rad-027-167",
  printings: ["rad-027-167"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        targets: [{ kind: "unit" }],
        effects: [{ type: "buff", to: { target: 0 }, alreadyBuffedMight: 2 }],
      },
    ],
  },
};
