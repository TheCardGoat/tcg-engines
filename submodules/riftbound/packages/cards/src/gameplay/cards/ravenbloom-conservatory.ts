import type { CanonicalCardDefinition } from "../definition.ts";

/** Ravenbloom Conservatory */
export const card: CanonicalCardDefinition = {
  id: "sfd-215-221",
  printings: ["sfd-215-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "defend",
        effects: [
          {
            type: "inspectDeck",
            amount: 1,
            reveal: true,
            remainder: "rest",
            select: { kind: "spell", destination: "hand" },
          },
          { type: "recycleCards", to: { selected: "rest" } },
        ],
      },
    ],
  },
};
