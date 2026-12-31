import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/the-absence-born-of-nothing.generated.ts";

export const TheAbsenceBornOfNothing = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Defeat. Banish each player's top Oblivion card. Two different card types deal two to all opposing Clash cards.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "banish",
          target: { type: "card", zones: ["oblivion"], topOfOblivion: true },
          thenIfDifferentTypes: [
            {
              type: "dealDamage",
              target: {
                type: "card",
                zones: ["clash"],
                controller: "opponent",
                cardTypes: ["clash"],
              },
              damageType: "non-clash",
              amount: 2,
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      trigger: { event: "banished" },
      text: "Void (BBB). Lose one health, return this card to play and banish it at the end of this turn.",
      voidCost: { total: 3, pips: { black: 3 } },
      effects: [
        { type: "loseHealth", controller: "friendly", amount: 1 },
        {
          type: "tutor",
          target: { type: "source", zones: ["banished"] },
          destination: "clash",
          controller: "friendly",
          amount: 1,
          banishAtEndOfThisTurn: true,
        },
      ],
    },
  ],
});
