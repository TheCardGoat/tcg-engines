import type { CanonicalCardDefinition } from "../definition.ts";

/** Nami, Headstrong */
export const card: CanonicalCardDefinition = {
  id: "unl-052-219",
  printings: ["unl-052-219"],
  behavior: {
    effects: [],
    additionalCost: { power: 1 },
    triggers: [
      {
        event: "play",
        requiresAdditionalCost: true,
        targets: [{ kind: "unit", relation: "enemy" }],
        effects: [{ type: "stun", to: { target: 0 } }],
      },
      {
        event: "hold",
        effects: [
          {
            type: "delay",
            event: "play",
            once: true,
            filter: { kind: "unit", relation: "friendly" },
            ability: {
              effects: [
                { type: "ready", to: "subject" },
                { type: "buff", to: "subject" },
              ],
            },
          },
        ],
      },
    ],
  },
};
