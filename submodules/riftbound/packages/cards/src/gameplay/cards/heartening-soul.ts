import type { CanonicalCardDefinition } from "../definition.ts";

/** Heartening Soul */
export const card: CanonicalCardDefinition = {
  id: "rad-040-167",
  printings: ["rad-040-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "legend", relation: "friendly" }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
    friendlyLegendAbilities: [
      {
        exhaust: true,
        targets: [{ kind: "unit" }],
        effects: [{ type: "modify", amount: 3, to: { target: 0 } }],
      },
    ],
  },
};
