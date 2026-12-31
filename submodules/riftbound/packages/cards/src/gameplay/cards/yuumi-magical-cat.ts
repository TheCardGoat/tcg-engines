import type { CanonicalCardDefinition } from "../definition.ts";

/** Yuumi, Magical Cat */
export const card: CanonicalCardDefinition = {
  id: "unl-056-219",
  printings: ["unl-056-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "attack",
        additionalEvents: ["defend"],
        targets: [{ kind: "unit", relation: "friendly", other: true, here: true }],
        effects: [
          { type: "modify", amount: 3, to: { target: 0 } },
          { type: "keyword", keyword: "tank", amount: 1, to: { target: 0 } },
        ],
      },
    ],
  },
};
