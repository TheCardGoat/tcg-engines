import type { CanonicalCardDefinition } from "../definition.ts";

/** Rumble, Hotheaded */
export const card: CanonicalCardDefinition = {
  id: "sfd-026-221",
  printings: ["sfd-026-221", "sfd-026a-221"],
  behavior: {
    effects: [],
    taggedKeywords: { tag: "Mech", keywords: { assault: 1 } },
    triggers: [
      {
        event: "conquer",
        optional: true,
        cardCosts: [
          {
            type: "recycle",
            from: "board",
            kinds: ["unit"],
            other: true,
            amount: 1,
            rememberMight: "recycled",
          },
        ],
        targets: [{ kind: "unit", zone: "trash", owner: "self", tag: "Mech" }],
        effects: [
          { type: "playCard", to: { target: 0 }, energyDiscount: { paidMight: "recycled" } },
        ],
      },
    ],
  },
};
