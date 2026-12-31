import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Hall of Legends */
export const card: CanonicalCardDefinition = {
  id: "sfd-210-221",
  printings: ["sfd-210-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [
          {
            type: "selectCards",
            key: "legend",
            from: { board: { kind: "legend", relation: "friendly" } },
            max: 1,
          },
          { type: "ready", to: { selected: "legend" } },
        ],
      },
    ],
  },
};
