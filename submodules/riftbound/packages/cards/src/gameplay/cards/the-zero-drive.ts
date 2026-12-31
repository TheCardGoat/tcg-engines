import type { CanonicalCardDefinition } from "../definition.ts";
import { equip } from "../spiritforged-helpers.ts";

/** The Zero Drive */
export const card: CanonicalCardDefinition = {
  id: "sfd-090-221",
  printings: ["sfd-090-221"],
  behavior: {
    effects: [],
    activated: [
      equip("mind", 1),
      {
        cost: { energy: 3, power: 1, domains: ["mind"] },
        cardCosts: [{ type: "banish", amount: 1, self: true }],
        effects: [{ type: "playCard", to: { banishedWith: "units" }, ignoreCost: "base" }],
      },
    ],
    attachment: {
      triggers: [
        {
          event: "death",
          deathknell: true,
          effects: [{ type: "banish", to: { selfIn: "trash" }, link: "units" }],
        },
      ],
    },
  },
};
