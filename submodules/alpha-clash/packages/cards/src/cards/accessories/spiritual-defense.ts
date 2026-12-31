import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/spiritual-defense.generated.ts";

export const SpiritualDefense = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayCardType", cardType: "clash", costAtMost: 2 },
  effects: [
    {
      type: "onIncomingClashEnter",
      effects: [
        {
          type: "modifyStats",
          target: { type: "eventCard", zones: ["clash"] },
          attack: -1,
          defense: -1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
