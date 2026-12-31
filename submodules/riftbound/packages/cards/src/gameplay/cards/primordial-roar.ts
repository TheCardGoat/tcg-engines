import type { CanonicalCardDefinition } from "../definition.ts";

/** Primordial Roar */
export const card: CanonicalCardDefinition = {
  id: "rad-082-167",
  printings: ["rad-082-167"],
  behavior: {
    keywords: { showOff: 1 },
    showOff: [{ kind: "unit" }],
    targets: [{ kind: "unit", activeIf: { showedOff: 0 } }],
    effects: [
      {
        type: "ifShowedOff",
        instance: 0,
        effects: [
          {
            type: "damage",
            amount: { shownOff: { instance: 0, stat: "might" } },
            to: { target: 0 },
          },
        ],
      },
    ],
  },
};
