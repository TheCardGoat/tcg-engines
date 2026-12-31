import type { CanonicalCardDefinition } from "../definition.ts";

/** Ivern, Nurturer */
export const card: CanonicalCardDefinition = {
  id: "unl-051-219",
  printings: ["unl-051-219", "unl-051a-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        additionalEvents: ["hold"],
        effects: [
          {
            type: "inspectDeck",
            amount: 3,
            remainder: "ivernRest",
            select: {
              key: "ivernUnit",
              kind: "unit",
              optional: true,
              destination: "draw",
              reveal: true,
            },
          },
          { type: "remember", key: "ivernRevealed", from: { selected: "ivernUnit" } },
          { type: "recycleCards", to: { selected: "ivernRest" } },
          {
            type: "ifRemembered",
            key: "ivernRevealed",
            anyTag: ["Bird", "Cat", "Dog", "Poro"],
            effects: [
              {
                type: "reflexive",
                ability: {
                  targets: [{ kind: "unit", relation: "friendly" }],
                  effects: [{ type: "buff", to: { target: 0 } }],
                },
              },
            ],
          },
        ],
      },
    ],
  },
};
