import type { CanonicalCardDefinition } from "../definition.ts";

/** Whirling Twirligig */
export const card: CanonicalCardDefinition = {
  id: "rad-022-167",
  printings: ["rad-022-167"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        effects: [
          { type: "token", cardId: "unl-t05", amount: 1, location: "base", exhausted: true },
        ],
      },
      {
        exhaust: true,
        cardCosts: [{ type: "kill", amount: 1, kinds: ["gear"] }],
        effects: [{ type: "token", cardId: "ven-t04", amount: 1, location: "choose" }],
      },
      {
        exhaust: true,
        cardCosts: [{ type: "kill", amount: 1, kinds: ["unit"] }],
        effects: [{ type: "token", cardId: "token:mech", amount: 1, location: "choose" }],
      },
    ],
  },
};
