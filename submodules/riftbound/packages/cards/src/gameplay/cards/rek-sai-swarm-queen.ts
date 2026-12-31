import type { CanonicalCardDefinition } from "../definition.ts";

/** Rek'Sai, Swarm Queen */
export const card: CanonicalCardDefinition = {
  id: "sfd-170-221",
  printings: ["sfd-170-221", "sfd-170a-221"],
  // Spiritforged FAQ: banish the chosen card before its pending play.
  behavior: {
    effects: [],
    triggers: [
      {
        event: "attack",
        optional: true,
        effects: [
          {
            type: "inspectDeck",
            amount: 2,
            reveal: true,
            remainder: "rest",
            select: { key: "selected", optional: true, destination: "banished" },
          },
          { type: "playCard", to: { selected: "selected" }, location: "hereOptionalIfUnit" },
          { type: "recycleCards", to: { selected: "rest" } },
        ],
      },
    ],
  },
};
