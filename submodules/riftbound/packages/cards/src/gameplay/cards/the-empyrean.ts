import type { CanonicalCardDefinition } from "../definition.ts";

/** The Empyrean */
export const card: CanonicalCardDefinition = {
  id: "rad-060-167",
  printings: ["rad-060-167"],
  behavior: {
    effects: [],
    keywords: { showOff: 1 },
    showOff: [{ card: true }],
    triggers: [
      {
        event: "play",
        condition: { showedOff: 0 },
        effects: [
          { type: "predict", amount: { shownOff: { instance: 0, stat: "power" } } },
          { type: "draw", amount: 2 },
        ],
      },
    ],
  },
};
