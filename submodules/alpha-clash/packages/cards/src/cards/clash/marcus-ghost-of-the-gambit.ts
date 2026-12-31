import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/marcus-ghost-of-the-gambit.generated.ts";
export const MarcusGhostOfTheGambit = defineCard(acPrintedCard, {
  keywords: ["exclusive", "interception", "safeguard"],
  abilities: [
    {
      kind: "activated",
      text: "Counter - Play: You may send this card and another Clash card you control to Oblivion. If you do, negate an Action card being played.",
      counter: "play",
      condition: { type: "answeredPlayCardType", cardType: "action" },
      effects: [
        {
          type: "optionalSendSourceAndCard",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            cardTypes: ["clash"],
            excludeSelf: true,
          },
          then: [{ type: "negate" }],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Challenge: Clashgrounds cost one resource of any color less for the rest of this turn.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [
        {
          type: "grantAbility",
          target: { type: "contender", controller: "friendly" },
          duration: "endOfTurn",
          ability: {
            kind: "static",
            text: "Clashgrounds cost one less resource of any color this turn.",
            playCostReduction: {
              target: { type: "card", controller: "friendly", cardTypes: ["clashground"] },
              amount: 1,
              anyColor: true,
            },
          },
        },
      ],
    },
  ],
});
