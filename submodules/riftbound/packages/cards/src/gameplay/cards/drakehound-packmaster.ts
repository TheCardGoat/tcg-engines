import type { CanonicalCardDefinition } from "../definition.ts";

/** Drakehound Packmaster */
export const card: CanonicalCardDefinition = {
  id: "rad-018-167",
  printings: ["rad-018-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [
          {
            type: "inspectDeck",
            player: "opponent",
            inspector: "self",
            amount: 1,
            reveal: true,
            revealBy: "self",
            remainder: "packRest",
            select: { key: "packCard", destination: "banished" },
          },
          { type: "playCard", to: { selected: "packCard" }, ignoreCost: "base" },
          { type: "recycleCards", to: { selected: "packRest" } },
        ],
      },
    ],
  },
};
