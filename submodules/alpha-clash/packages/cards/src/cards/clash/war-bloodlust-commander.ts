import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-bloodlust-commander.generated.ts";

export const WarBloodlustCommander = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: If you control a Harbinger Contender, create a War Minion.",
      trigger: { event: "attackDeclared" },
      condition: { type: "contenderHasSymbol", controller: "friendly", symbol: "harbinger" },
      recheckConditionOnResolution: true,
      effects: [
        {
          type: "createTokens",
          amount: 1,
          token: {
            cardType: "clash",
            name: "War Minion",
            colors: ["red"],
            affiliation: "harbinger",
            attack: 1,
            defense: 1,
          },
        },
      ],
    },
    {
      kind: "triggered",
      text: "The first time each turn a friendly Harbinger Clash token deals clash damage to a Contender, draw a card.",
      trigger: { event: "dealtClashDamageToContender", firstHarbingerTokenHitThisTurn: true },
      observer: {
        controller: "friendly",
        cardTypes: ["clash"],
        tokenOnly: true,
        affiliations: ["harbinger"],
      },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
