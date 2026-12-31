import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/evil-expedition.generated.ts";
export const EvilExpedition = defineCard(acPrintedCard, {
  effects: [
    {
      type: "grantAbility",
      target: {
        type: "card",
        cardTypes: ["contender"],
        zones: ["contender"],
        controller: "friendly",
        nameIncludes: "Magnate",
        chosen: true,
      },
      duration: "endOfTurn",
      ability: {
        kind: "triggered",
        text: "Trigger - Attack: Reveal the top card. Take an Action; otherwise you may bottom it.",
        trigger: { event: "attackDeclared" },
        effects: [
          {
            type: "revealTop",
            controller: "friendly",
            count: 1,
            bind: "expedition-top",
            remainder: "topOfDeck",
          },
          {
            type: "conditional",
            condition: { type: "boundCardType", binding: "expedition-top", cardTypes: ["action"] },
            then: [
              {
                type: "tutor",
                controller: "friendly",
                target: { type: "bound", binding: "expedition-top" },
                destination: "hand",
              },
            ],
            otherwise: [
              {
                type: "conditional",
                condition: {
                  type: "boundCardType",
                  binding: "expedition-top",
                  cardTypes: ["contender", "clash", "accessory", "clashground"],
                },
                then: [
                  {
                    type: "optional",
                    prompt: "Put the revealed card on the bottom?",
                    effects: [
                      {
                        type: "tutor",
                        controller: "friendly",
                        target: { type: "bound", binding: "expedition-top" },
                        destination: "bottomOfDeck",
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    },
  ],
});
