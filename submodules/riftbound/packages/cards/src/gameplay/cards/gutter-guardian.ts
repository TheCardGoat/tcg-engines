import type { CanonicalCardDefinition } from "../definition.ts";

/** Gutter Guardian */
export const card: CanonicalCardDefinition = {
  id: "rad-103-167",
  printings: ["rad-103-167"],
  behavior: {
    effects: [],
    keywords: { hidden: 1, showOff: 1 },
    showOff: [{ card: true, keyword: "hidden" }],
    triggers: [
      {
        event: "play",
        condition: { showedOff: 0 },
        effects: [{ type: "add", power: "universal" }],
      },
    ],
  },
};
