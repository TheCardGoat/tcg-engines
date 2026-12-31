import type { CanonicalCardDefinition } from "../definition.ts";

/** Vanguard Armory */
export const card: CanonicalCardDefinition = {
  id: "sfd-168-221",
  printings: ["sfd-168-221"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        effects: [{ type: "token", cardId: "ogn-271-298", amount: 3, location: "choose" }],
      },
    ],
  },
};
