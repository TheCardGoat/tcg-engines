import type { CanonicalCardDefinition } from "../definition.ts";

/** K'Sante, Dauntless */
export const card: CanonicalCardDefinition = {
  id: "rad-045-167",
  printings: ["rad-045-167", "rad-045a-167"],
  behavior: {
    effects: [],
    keywords: { shield: 1 },
    triggers: [
      {
        event: "attack",
        additionalEvents: ["defend"],
        targets: [{ kind: "unit", relation: "friendly", here: true }],
        effects: [
          {
            type: "keyword",
            keyword: "shield",
            amount: { keyword: "shield", of: { target: 0 } },
            to: { target: 0 },
          },
        ],
      },
    ],
  },
};
