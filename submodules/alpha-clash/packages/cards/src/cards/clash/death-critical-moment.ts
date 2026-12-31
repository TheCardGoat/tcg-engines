import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-critical-moment.generated.ts";
export const DeathCriticalMoment = defineCard(acPrintedCard, {
  // This is a permanent's Counter effect (602.5), not an Ambush play permission.
  counterTags: [],
  abilities: [
    {
      kind: "activated",
      text: "Counter - Trap: If the Trap being activated has Ambush, its controller's Contender loses one health.",
      counter: "trap",
      effects: [
        {
          type: "conditional",
          condition: {
            type: "answeredPlayCardType",
            cardType: "accessory",
            trapActivation: true,
            keywords: ["ambush"],
          },
          then: [{ type: "loseHealth", controller: "opponent", amount: 1 }],
        },
      ],
    },
  ],
});
