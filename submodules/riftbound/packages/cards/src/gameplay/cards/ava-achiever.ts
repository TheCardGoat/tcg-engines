import type { CanonicalCardDefinition } from "../definition.ts";

/** Ava Achiever */
export const card: CanonicalCardDefinition = {
  id: "ogn-107-298",
  printings: ["ogn-107-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "attack",
        optional: true,
        cost: { energy: 0, power: 1, domains: ["mind"] },
        effects: [
          {
            type: "selectCards",
            key: "avaHidden",
            from: { hand: "self", keyword: "hidden" },
            min: 0,
            max: 1,
          },
          {
            type: "playCard",
            to: { selected: "avaHidden" },
            ignoreCost: "base",
            location: "hereIfUnit",
          },
        ],
      },
    ],
  },
};
