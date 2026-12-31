import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, equipment } from "../spiritforged-helpers.ts";

/** Veiled Temple */
export const card: CanonicalCardDefinition = {
  id: "sfd-221-221",
  printings: ["sfd-221-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        optional: true,
        targets: [{ kind: "gear", relation: "friendly" }],
        effects: [
          { type: "ready", to: { target: 0 } },
          {
            type: "ifCard",
            to: { target: 0 },
            condition: "equipment",
            effects: [
              {
                type: "choose",
                options: [
                  { label: "Leave attached", effects: [] },
                  { label: "Detach", effects: [{ type: "detach", to: { target: 0 } }] },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
};
