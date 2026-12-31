import type { CanonicalCardDefinition } from "../definition.ts";
import { inspectUnit } from "../unleashed-helpers.ts";

/** Rift Herald */
export const card: CanonicalCardDefinition = {
  id: "unl-179-219",
  printings: ["unl-179-219", "unl-179a-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        condition: "moveBattlefield",
        effects: [inspectUnit, { type: "recycleCards", to: { selected: "unitLook" } }],
      },
      {
        event: "death",
        deathknell: true,
        effects: [
          {
            type: "selectCards",
            key: "heraldUnit",
            from: { hand: "self", kind: "unit" },
            min: 0,
            max: 1,
          },
          {
            type: "playCard",
            to: { selected: "heraldUnit" },
            ignoreCost: "energy",
            location: "base",
          },
        ],
      },
    ],
  },
};
