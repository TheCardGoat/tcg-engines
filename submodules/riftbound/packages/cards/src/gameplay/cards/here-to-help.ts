import type { CanonicalCardDefinition } from "../definition.ts";

/** Here to Help */
export const card: CanonicalCardDefinition = {
  id: "sfd-111-221",
  printings: ["sfd-111-221"],
  behavior: {
    timing: "action",
    keywords: { hidden: 1 },
    effects: [
      { type: "selectCards", key: "unit", from: { hand: "self", kind: "unit" }, min: 0, max: 1 },
      {
        type: "playCard",
        to: { selected: "unit" },
        energyDiscount: 3,
        location: "controlledBattlefield",
      },
    ],
  },
};
