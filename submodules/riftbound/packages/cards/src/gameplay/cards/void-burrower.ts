import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Void Burrower */
export const card: CanonicalCardDefinition = {
  id: "sfd-187-221",
  printings: ["sfd-187-221", "sfd-243-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        scope: "friendly",
        optional: true,
        exhaust: true,
        effects: [
          {
            type: "inspectDeck",
            amount: 2,
            reveal: true,
            remainder: "rest",
            select: { key: "selected", optional: true, destination: "banished" },
          },
          { type: "playCard", to: { selected: "selected" } },
          { type: "recycleCards", to: { selected: "rest" } },
        ],
      },
    ],
  },
};
