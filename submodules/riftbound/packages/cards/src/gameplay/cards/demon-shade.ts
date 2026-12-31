import type { CanonicalCardDefinition } from "../definition.ts";

/** Demon Shade */
export const card: CanonicalCardDefinition = {
  id: "rad-102-167",
  printings: ["rad-102-167"],
  behavior: {
    keywords: { hidden: 1 },
    effects: [],
    modes: [
      {
        label: "Move to an open battlefield",
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "move", to: { target: 0 }, choice: 0, restriction: "open" }],
      },
      {
        label: "Grant Ganking if no battlefields are open",
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [
          {
            type: "if",
            condition: "noOpenBattlefields",
            effects: [{ type: "keyword", keyword: "ganking", amount: 1, to: { target: 0 } }],
          },
        ],
      },
    ],
  },
};
