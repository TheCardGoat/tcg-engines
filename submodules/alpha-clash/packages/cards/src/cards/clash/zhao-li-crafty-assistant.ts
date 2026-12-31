import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/zhao-li-crafty-assistant.generated.ts";

export const ZhaoLiCraftyAssistant = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Return a Cao Ling Clash with initial cost up to four from Oblivion on defeat.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "returnToHand",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            cardTypes: ["clash"],
            characterName: "Cao Ling",
            costAtMost: 4,
            chosen: true,
          },
        },
      ],
    },
  ],
});
