import type { CanonicalCardDefinition } from "../definition.ts";

/** Raving Witness */
export const card: CanonicalCardDefinition = {
  id: "rad-074-167",
  printings: ["rad-074-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        effects: [
          { type: "inspectDeck", amount: 1, reveal: true, remainder: "witnessTop" },
          { type: "remember", from: { selected: "witnessTop" }, key: "witnessCard" },
          {
            type: "ifRemembered",
            key: "witnessCard",
            kind: "unit",
            minMight: 5,
            effects: [{ type: "drawCards", to: { selected: "witnessTop" } }],
            otherwise: [{ type: "recycleCards", to: { selected: "witnessTop" } }],
          },
        ],
      },
    ],
  },
};
