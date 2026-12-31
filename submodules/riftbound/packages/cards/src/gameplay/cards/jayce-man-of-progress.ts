import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Jayce, Man of Progress */
export const card: CanonicalCardDefinition = {
  id: "sfd-084-221",
  printings: ["sfd-084-221", "ven-175-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        optional: true,
        targets: [{ kind: "gear", relation: "friendly" }],
        effects: [
          {
            type: "kill",
            to: { target: 0 },
            ifKilled: [
              {
                type: "allowPlayFromHand",
                allowance: { kind: "gear", maxEnergy: 7, ignoreCost: "energy" },
              },
            ],
          },
        ],
      },
    ],
  },
};
