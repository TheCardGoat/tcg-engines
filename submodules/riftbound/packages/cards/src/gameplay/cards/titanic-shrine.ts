import type { CanonicalCardDefinition } from "../definition.ts";

/** Titanic Shrine */
export const card: CanonicalCardDefinition = {
  id: "rad-089-167",
  printings: ["rad-089-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "unit", mightGreaterThanOtherUnits: true },
        exhaust: true,
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
