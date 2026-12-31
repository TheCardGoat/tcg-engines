import type { CanonicalCardDefinition } from "../definition.ts";

/** Rumble, Scrapper */
export const card: CanonicalCardDefinition = {
  id: "sfd-089-221",
  printings: ["sfd-089-221", "sfd-089a-221"],
  behavior: {
    effects: [],
    taggedMight: { tag: "Mech", amount: 1 },
    triggers: [
      {
        event: "hold",
        effects: [{ type: "token", cardId: "token:mech", amount: 1, location: "base" }],
      },
    ],
  },
};
