import type { CanonicalCardDefinition } from "../definition.ts";

/** Forgotten Relic */
export const card: CanonicalCardDefinition = {
  id: "ven-108-166",
  printings: ["ven-108-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        additionalEvents: ["begin"],
        effects: [
          { type: "burn", amount: 1, remember: "relicBurn" },
          {
            type: "ifRemembered",
            key: "relicBurn",
            kind: "unit",
            effects: [
              {
                type: "reflexive",
                inheritMemory: { from: "relicBurn", to: "burnedUnit" },
                ability: {
                  targets: [{ kind: "unit", relation: "friendly" }],
                  effects: [
                    {
                      type: "modify",
                      to: { target: 0 },
                      amount: { remembered: "burnedUnit", stat: "might" },
                    },
                  ],
                },
              },
            ],
          },
        ],
      },
    ],
  },
};
