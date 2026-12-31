import { ILLICIT_GOODS } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/the-cloak-room.generated.ts";

export const TheCloakRoom = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "The chosen player creates an Illicit Goods.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "createTokens",
          token: ILLICIT_GOODS,
          target: { type: "player", controller: "any", chosen: true },
          amount: 1,
        },
      ],
    },
    {
      kind: "activated",
      text: "Counter an attack by sending a token Accessory away for +1 defense.",
      counter: "attack",
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            zones: ["accessory", "clash"],
            cardTypes: ["accessory"],
            tokenOnly: true,
            chosen: true,
          },
        },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "modifyStats",
              target: { type: "contender", controller: "friendly" },
              defense: 1,
              duration: "endOfClash",
            },
          ],
        },
      ],
    },
  ],
});
