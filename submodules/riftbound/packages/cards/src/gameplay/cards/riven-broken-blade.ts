import type { CanonicalCardDefinition } from "../definition.ts";

/** Riven, Broken Blade */
export const card: CanonicalCardDefinition = {
  id: "rad-043-167",
  printings: ["rad-043-167", "rad-043a-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "exhaust",
        modesOncePerTurn: true,
        effects: [],
        modes: [
          { label: "Buff Riven", effects: [{ type: "buff", to: "self" }] },
          {
            label: "Spend Riven's buff to stun an enemy",
            targets: [{ kind: "unit", relation: "enemy" }],
            effects: [
              {
                type: "spendBuff",
                amount: 1,
                to: "self",
                effects: [{ type: "stun", to: { target: 0 } }],
              },
            ],
          },
          {
            label: "Spend Riven's buff to ready her",
            effects: [
              {
                type: "spendBuff",
                amount: 1,
                to: "self",
                effects: [{ type: "ready", to: "self" }],
              },
            ],
          },
        ],
      },
    ],
  },
};
