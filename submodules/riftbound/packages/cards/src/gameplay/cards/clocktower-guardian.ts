import type { CanonicalCardDefinition } from "../definition.ts";

/** Clocktower Guardian */
export const card: CanonicalCardDefinition = {
  id: "rad-067-167",
  printings: ["rad-067-167"],
  behavior: {
    effects: [],
    triggers: [
      { event: "play", additionalEvents: ["hold"], effects: [{ type: "predict", amount: 3 }] },
      {
        event: "death",
        deathknell: true,
        effects: [
          { type: "banishTop", amount: 1, remember: "guardianTop" },
          {
            type: "ifCount",
            of: { selected: "guardianTop" },
            count: 1,
            effects: [
              {
                type: "choose",
                options: [
                  {
                    label: "Play the banished card",
                    effects: [
                      { type: "playCard", to: { selected: "guardianTop" }, ignoreCost: "energy" },
                    ],
                  },
                  { label: "Leave it banished", effects: [] },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
};
