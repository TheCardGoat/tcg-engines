import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/anzudak-wrathbringer.generated.ts";

export const AnzudakWrathbringer = defineCard(acPrintedCard, {
  symbols: ["sentinel"],
  abilities: [
    {
      kind: "triggered",
      text: "On the first non-Ambush Trap you activate on an opponent's turn, get +0/+1, then may draw.",
      healthThreshold: 30,
      trigger: { event: "trapActivated" },
      observer: {
        controller: "friendly",
        cardTypes: ["accessory"],
        subtypes: ["trap"],
        excludeKeywords: ["ambush"],
      },
      oncePerTurn: true,
      condition: { type: "activeTurn", owner: "opponent" },
      effects: [
        {
          type: "modifyStats",
          target: { type: "source" },
          attack: 0,
          defense: 1,
          duration: "endOfTurn",
        },
        {
          type: "optional",
          prompt: "Draw a card?",
          effects: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
    {
      kind: "triggered",
      text: "When you resolve Wrath, may deal one damage to target Clash card.",
      trigger: { event: "wrathResolved" },
      optional: true,
      effects: [
        {
          type: "dealDamage",
          damageType: "non-clash",
          target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
          amount: 1,
        },
      ],
    },
    {
      kind: "static",
      text: "Your Dragons get Enrage 1.",
      healthThreshold: 15,
      grantKeyword: {
        keyword: "enrage",
        value: 1,
        target: { type: "card", controller: "friendly", affiliations: ["dragon"] },
      },
    },
  ],
});
