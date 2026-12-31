import type { CanonicalCardDefinition } from "../definition.ts";

/** Piltovan Guidebot */
export const card: CanonicalCardDefinition = {
  id: "rad-057-167",
  printings: ["rad-057-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { card: true },
        optional: true,
        effects: [
          {
            type: "setBaseMight",
            to: "self",
            amount: { eventSubjectEnergy: true },
          },
        ],
      },
    ],
  },
};
