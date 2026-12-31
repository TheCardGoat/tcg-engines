import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/webber-s-binoculars.generated.ts";
export const WebberSBinoculars = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When the attached Clash attacks, you may engage this Weapon to look at three cards, take a cheap Accessory or Clash, then order the rest on the bottom.",
      trigger: { event: "attackDeclared" },
      condition: { type: "hostIsAttacker" },
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "lookTopPick",
          amount: 3,
          revealPick: true,
          target: {
            type: "card",
            controller: "friendly",
            zones: ["deck"],
            cardTypes: ["accessory", "clash"],
            costAtMost: 2,
          },
        },
      ],
    },
  ],
});
