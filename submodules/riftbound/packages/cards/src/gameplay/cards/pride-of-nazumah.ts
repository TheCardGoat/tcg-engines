import type { CanonicalCardDefinition } from "../definition.ts";

/** Pride of Nazumah */
export const card: CanonicalCardDefinition = {
  id: "rad-147-167",
  printings: ["rad-147-167", "rad-172-167"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        cost: { energy: 1, power: 0, domains: [] },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "grantAssaultFromShield", to: { target: 0 } }],
      },
    ],
  },
};
