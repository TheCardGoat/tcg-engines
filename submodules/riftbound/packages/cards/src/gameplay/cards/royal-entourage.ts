import type { CanonicalCardDefinition } from "../definition.ts";

/** Royal Entourage */
export const card: CanonicalCardDefinition = {
  id: "sfd-039-221",
  printings: ["sfd-039-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "legend" }],
        effects: [
          {
            type: "choose",
            options: [
              { label: "Ready the legend", effects: [{ type: "ready", to: { target: 0 } }] },
              { label: "Exhaust the legend", effects: [{ type: "exhaust", to: { target: 0 } }] },
            ],
          },
        ],
      },
    ],
  },
};
