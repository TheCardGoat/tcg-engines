import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster-banished-one.generated.ts";

export const DoomcasterBanishedOne = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Challenge: Conquer: Banish the bottom card of the defender's deck and deal two to that defender for a Clash card.",
      trigger: { event: "dealtClashDamageToContender" },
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
      recheckConditionOnResolution: true,
      effects: [
        { type: "banish", target: { type: "deckBottom", controller: "opponent" }, bind: "bottom" },
        {
          type: "conditional",
          condition: { type: "boundCardType", binding: "bottom", cardTypes: ["clash"] },
          then: [
            {
              type: "dealDamage",
              damageType: "non-clash",
              target: { type: "eventCard", zones: ["contender"] },
              amount: 2,
            },
          ],
        },
      ],
    },
  ],
});
