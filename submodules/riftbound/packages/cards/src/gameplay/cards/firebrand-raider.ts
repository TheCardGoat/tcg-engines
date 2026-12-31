import type { CanonicalCardDefinition } from "../definition.ts";

/** Firebrand Raider */
export const card: CanonicalCardDefinition = {
  id: "rad-019-167",
  printings: ["rad-019-167"],
  behavior: {
    effects: [],
    entersReady: true,
    otherUnitsEnterReady: true,
    preventUnitAwaken: true,
    triggers: [
      {
        event: "play",
        effects: [{ type: "ready", to: { all: { kind: "unit", relation: "enemy" } } }],
      },
    ],
  },
};
