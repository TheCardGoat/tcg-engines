import type { CanonicalCardDefinition } from "../definition.ts";

/** Apprentice Smith */
export const card: CanonicalCardDefinition = {
  id: "sfd-041-221",
  printings: ["sfd-041-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        effects: [
          {
            type: "inspectDeck",
            amount: 1,
            reveal: true,
            remainder: "rest",
            select: { kind: "gear", destination: "draw" },
          },
          { type: "recycleCards", to: { selected: "rest" } },
        ],
      },
    ],
  },
};
