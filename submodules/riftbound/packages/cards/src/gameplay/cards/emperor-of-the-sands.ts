import type { CanonicalCardDefinition } from "../definition.ts";

/** Emperor of the Sands */
export const card: CanonicalCardDefinition = {
  id: "sfd-197-221",
  printings: ["sfd-197-221", "sfd-247-221"],
  behavior: {
    effects: [],
    namedKeywords: { name: "Sand Soldier", keywords: { weaponmaster: 1 } },
    activated: [
      {
        exhaust: true,
        cost: { energy: 1, power: 0, domains: [] },
        condition: { playedTag: "Equipment" },
        effects: [{ type: "token", cardId: "token:sand-soldier", amount: 1, location: "base" }],
      },
    ],
  },
};
