import type { CanonicalCardDefinition } from "../definition.ts";

/** Guards! */
export const card: CanonicalCardDefinition = {
  id: "sfd-154-221",
  printings: ["sfd-154-221"],
  // Current errata separates the follow-up instructions into reflexive triggers.
  behavior: {
    keywords: { hidden: 1 },
    effects: [
      {
        type: "token",
        cardId: "token:sand-soldier",
        amount: 1,
        location: "choose",
        remember: "soldiers",
      },
      {
        type: "reflexive",
        selection: "soldiers",
        ability: {
          optional: true,
          cost: { energy: 0, power: 1, domains: ["order"] },
          effects: [{ type: "ready", to: "linked" }],
        },
      },
    ],
  },
};
