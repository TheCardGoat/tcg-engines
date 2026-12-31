import type { CanonicalCardDefinition } from "../definition.ts";

/** Bedeviling Stranger */
export const card: CanonicalCardDefinition = {
  id: "rad-107-167",
  printings: ["rad-107-167"],
  behavior: {
    effects: [],
    keywords: { hidden: 1 },
    triggers: [
      {
        event: "play",
        targets: [
          { kind: "battlefield" },
          { kind: "unit", relation: "enemy", atBattlefieldTarget: 0, min: 0, max: 1 },
        ],
        effects: [
          {
            type: "ifCount",
            of: { atBattlefield: 0, relation: "any" },
            count: 4,
            atLeast: true,
            effects: [{ type: "return", to: { target: 1 } }],
          },
        ],
      },
    ],
  },
};
