import type { CanonicalCardDefinition } from "../definition.ts";

/** Iascylla */
export const card: CanonicalCardDefinition = {
  id: "unl-050-219",
  printings: ["unl-050-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "hold",
        effects: [
          {
            type: "delay",
            event: "main",
            atEventLocation: true,
            ability: {
              optional: true,
              targets: [{ kind: "unit", relation: "enemy" }],
              effects: [{ type: "moveToEventLocation", to: { target: 0 } }],
            },
          },
        ],
      },
    ],
  },
};
