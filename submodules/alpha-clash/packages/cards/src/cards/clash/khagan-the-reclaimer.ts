import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/khagan-the-reclaimer.generated.ts";

export const KhaganTheReclaimer = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Send this Clash to recover a low-cost Contender Weapon sent this turn.",
      counter: "play",
      effects: [
        { type: "sendToOblivion", target: { type: "source" } },
        {
          type: "selectCards",
          target: {
            type: "card",
            zones: ["oblivion"],
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["contender-weapon"],
            costAtMost: 2,
            sentThisTurn: true,
          },
          min: 1,
          max: 1,
          then: [{ type: "returnToHand", target: { type: "selected", zones: ["oblivion"] } }],
        },
      ],
    },
  ],
});
