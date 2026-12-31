import type { CanonicalCardDefinition } from "../definition.ts";

/** Hwei, Brooding Painter */
export const card: CanonicalCardDefinition = {
  id: "unl-080-219",
  printings: ["unl-080-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        effects: [
          { type: "draw", amount: 1 },
          { type: "discard", amount: 1, remember: "hweiDiscard" },
          {
            type: "ifRemembered",
            key: "hweiDiscard",
            kind: "spell",
            effects: [
              {
                type: "reflexive",
                batch: "hweiDiscard",
                ability: { effects: [{ type: "draw", amount: 1 }] },
              },
            ],
          },
          {
            type: "ifRemembered",
            key: "hweiDiscard",
            kind: "gear",
            effects: [
              {
                type: "reflexive",
                batch: "hweiDiscard",
                ability: {
                  targets: [{ kind: "rune", min: 0, max: 2 }],
                  effects: [{ type: "ready", to: { target: 0 } }],
                },
              },
            ],
          },
          {
            type: "ifRemembered",
            key: "hweiDiscard",
            kind: "unit",
            effects: [
              {
                type: "reflexive",
                batch: "hweiDiscard",
                ability: { effects: [{ type: "modify", to: "self", amount: 3 }] },
              },
            ],
          },
        ],
      },
    ],
  },
};
