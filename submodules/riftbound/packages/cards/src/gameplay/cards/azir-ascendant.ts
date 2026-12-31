import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Azir, Ascendant */
export const card: CanonicalCardDefinition = {
  id: "sfd-050-221",
  printings: ["sfd-050-221", "sfd-050a-221"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "action",
        oncePerTurn: true,
        cost: { energy: 0, power: 1, domains: ["calm"] },
        targets: [
          friendly,
          { kind: "card", tag: "Equipment", attachedToTarget: 0, ifTargetEquipped: 0 },
        ],
        effects: [
          { type: "exchangeLocations", first: "self", second: { target: 0 } },
          {
            type: "ifCard",
            to: { target: 0 },
            condition: "equipped",
            effects: [
              {
                type: "choose",
                options: [
                  {
                    label: "Attach the chosen Equipment",
                    effects: [{ type: "attach", to: { target: 1 }, unit: "self" }],
                  },
                  { label: "Leave it attached", effects: [] },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
};
