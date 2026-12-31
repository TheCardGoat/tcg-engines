import type { CanonicalCardDefinition } from "../definition.ts";

/** Pitiless Stalker */
export const card: CanonicalCardDefinition = {
  id: "rad-104-167",
  printings: ["rad-104-167"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        targets: [{ kind: "unit", relation: "enemy" }],
        effects: [{ type: "stun", to: { target: 0 } }],
      },
    ],
  },
};
