import type { CanonicalCardDefinition } from "../definition.ts";

/** Angler Wyrm */
export const card: CanonicalCardDefinition = {
  id: "rad-113-167",
  printings: ["rad-113-167"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    activated: [
      {
        exhaust: true,
        targets: [{ kind: "player", relation: "enemy" }],
        effects: [
          {
            type: "if",
            condition: "sourceAtBattlefield",
            effects: [
              {
                type: "selectCards",
                key: "anglerUnit",
                player: { target: 0 },
                from: { board: { kind: "unit", relation: "friendly" } },
                moveToLocationOf: "self",
                min: 1,
                max: 1,
              },
              {
                type: "moveToLocation",
                to: { selected: "anglerUnit" },
                of: "self",
                battlefieldOnly: true,
                player: { target: 0 },
              },
            ],
          },
        ],
      },
    ],
  },
};
