import type { CanonicalCardDefinition } from "../definition.ts";

/** Fizz, Trickster */
export const card: CanonicalCardDefinition = {
  id: "sfd-140-221",
  printings: ["sfd-140-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        optional: true,
        targets: [{ kind: "spell", zone: "trash", owner: "self", maxEnergy: 3 }],
        effects: [
          { type: "playCard", to: { target: 0 }, ignoreCost: "energy", recycleAfter: true },
        ],
      },
    ],
  },
};
