import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/guardian-angel-the-unyielding.generated.ts";

export const GuardianAngelTheUnyielding = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "Enter: Put an opposing Clashground on top of its owner's deck.",
      effects: [
        {
          type: "returnToDeckTop",
          target: {
            type: "card",
            controller: "opponent",
            zones: ["clashground"],
            cardTypes: ["clashground"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "static",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clashground"],
          controller: "friendly",
          cardTypes: ["clashground"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      text: "Conquer: Siege 2.",
      grantKeyword: { keyword: "siege", value: 2, target: { type: "self" } },
    },
    {
      kind: "triggered",
      trigger: { event: "diminished", firstOfTypeInBatch: true },
      observer: { controller: "opponent", cardTypes: ["clashground"] },
      text: "Once per opposing Diminish containing a Clashground, recover a Clashground from Oblivion.",
      effects: [
        {
          type: "returnToHand",
          target: {
            type: "card",
            zones: ["oblivion"],
            controller: "friendly",
            cardTypes: ["clashground"],
            chosen: true,
          },
        },
      ],
    },
  ],
});
