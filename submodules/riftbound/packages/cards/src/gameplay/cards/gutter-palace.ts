import type { CanonicalCardDefinition } from "../definition.ts";

/** Gutter Palace */
export const card: CanonicalCardDefinition = {
  id: "unl-088-219",
  printings: ["unl-088-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "begin",
        condition: {
          all: [
            { handSize: 4 },
            { controlledCount: { kind: "unit", minimum: 4, maximum: 4, atBattlefield: true } },
          ],
        },
        effects: [{ type: "win" }],
      },
    ],
    activated: [
      {
        exhaust: true,
        cardCosts: [{ type: "discard", amount: 1 }],
        effects: [{ type: "token", cardId: "unl-t02", amount: 1, location: "choose" }],
      },
    ],
  },
};
