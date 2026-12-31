import type { CanonicalCardDefinition } from "../definition.ts";

/** Encore */
export const card: CanonicalCardDefinition = {
  id: "rad-152-167",
  printings: ["rad-152-167"],
  behavior: {
    effects: [],
    modeCount: 2,
    modes: [
      {
        label: "Deal 2 to a unit",
        targets: [{ kind: "unit" }],
        effects: [{ type: "damage", amount: 2, to: { target: 0 } }],
      },
      {
        label: "Play two Recruits",
        effects: [{ type: "token", cardId: "ven-t04", amount: 2, location: "choose" }],
      },
      {
        label: "Give up to two units +1 Might",
        targets: [{ kind: "unit", min: 0, max: 2 }],
        effects: [{ type: "modify", amount: 1, to: { target: 0 } }],
      },
      {
        label: "Look at two, draw one, recycle the other",
        effects: [
          {
            type: "inspectDeck",
            amount: 2,
            remainder: "encoreRest",
            select: { destination: "draw" },
          },
          { type: "recycleCards", to: { selected: "encoreRest" } },
        ],
      },
    ],
  },
};
