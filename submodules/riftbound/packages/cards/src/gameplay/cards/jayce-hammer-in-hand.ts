import type { CanonicalCardDefinition } from "../definition.ts";

/** Jayce, Hammer in Hand */
export const card: CanonicalCardDefinition = {
  id: "ven-088-166",
  printings: ["ven-088-166", "ven-088a-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "ready",
        effects: [],
        modes: [
          {
            label: "Assault 2",
            effects: [{ type: "keyword", to: "self", keyword: "assault", amount: 2 }],
          },
          {
            label: "Deflect 2",
            effects: [{ type: "keyword", to: "self", keyword: "deflect", amount: 2 }],
          },
          {
            label: "Ganking",
            effects: [{ type: "keyword", to: "self", keyword: "ganking", amount: 1 }],
          },
        ],
      },
    ],
  },
};
