import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/restoration.generated.ts";

export const Restoration = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is black.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["contender"],
        zones: ["contender"],
        colors: ["black"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "effectGroup",
      effects: [
        {
          type: "modifyStats",
          target: { type: "contenderOrClash", controller: "friendly", chosen: true },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
        {
          type: "optional",
          prompt: "Put a Clash card that costs one or less from an Oblivion into play engaged?",
          effects: [
            {
              type: "chooseTarget",
              target: {
                type: "card",
                controller: "any",
                zones: ["oblivion"],
                cardTypes: ["clash"],
                costAtMost: 1,
              },
              effects: [
                {
                  type: "tutor",
                  controller: "friendly",
                  target: {
                    type: "card",
                    controller: "any",
                    zones: ["oblivion"],
                    cardTypes: ["clash"],
                    costAtMost: 1,
                    chosen: true,
                  },
                  destination: "clash",
                  enterEngaged: true,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
