import type { CanonicalCardDefinition } from "../definition.ts";

/** Ultrasoft Poro */
export const card: CanonicalCardDefinition = {
  id: "unl-160-219",
  printings: ["unl-160-219"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        condition: "sourceAtBattlefield",
        effects: [{ type: "token", cardId: "unl-t02", amount: 2, location: "choose" }],
      },
    ],
  },
};
