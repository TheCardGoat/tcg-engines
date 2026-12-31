import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/skybound-terror.generated.ts";
const harm = {
  type: "dealDamage",
  amount: 5,
  damageType: "non-clash",
  target: { type: "contender", controller: "friendly" },
} as const;
const send = {
  type: "sendToOblivion",
  target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
} as const;
export const SkyboundTerror = defineCard(acPrintedCard, {
  playCondition: {
    text: "You must control a Clashground.",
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
  },
  effects: [
    {
      type: "wrath",
      effects: [
        { ...harm, target: { type: "contender", controller: "opponent" } },
        { ...send, target: { ...send.target, controller: "opponent" } },
      ],
      otherwise: [
        {
          type: "playerChoice",
          controller: "opponent",
          effects: [
            {
              type: "chooseOne",
              prompt: "Skybound Terror",
              options: [
                { label: "Take five damage", effects: [harm] },
                { label: "Send all your Clash cards", effects: [send] },
              ],
            },
          ],
        },
      ],
    },
  ],
});
