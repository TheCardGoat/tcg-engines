import type { CanonicalCardDefinition } from "../definition.ts";

/** Command: Attack */
export const card: CanonicalCardDefinition = {
  id: "rad-033-167",
  printings: ["rad-033-167"],
  behavior: {
    effects: [],
    modes: [
      {
        label: "Move a friendly Deploy gear",
        targets: [{ kind: "gear", relation: "friendly", keyword: "deploy" }],
        effects: [{ type: "move", to: { target: 0 }, choice: 0, restriction: "battlefield" }],
      },
      {
        label: "Look at five, draw a gear, recycle the rest",
        effects: [
          {
            type: "inspectDeck",
            amount: 5,
            remainder: "commandRest",
            select: { kind: "gear", optional: true, destination: "draw", reveal: true },
          },
          { type: "recycleCards", to: { selected: "commandRest" } },
        ],
      },
    ],
  },
};
