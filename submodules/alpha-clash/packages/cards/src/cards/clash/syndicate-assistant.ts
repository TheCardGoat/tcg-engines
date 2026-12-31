import { ILLICIT_GOODS } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/syndicate-assistant.generated.ts";

export const SyndicateAssistant = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Your opponent creates an Illicit Goods.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "createTokens", token: ILLICIT_GOODS, amount: 1, controller: "opponent" }],
    },
    {
      kind: "triggered",
      text: "Gain +1/+1 when an opposing Accessory goes to Oblivion.",
      trigger: { event: "putIntoOblivion" },
      observer: { controller: "opponent", zones: ["accessory", "clash"], cardTypes: ["accessory"] },
      effects: [
        {
          type: "modifyStats",
          attack: 1,
          defense: 1,
          target: { type: "self" },
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
