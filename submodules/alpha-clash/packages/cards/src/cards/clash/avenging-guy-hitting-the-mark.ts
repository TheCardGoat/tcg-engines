import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avenging-guy-hitting-the-mark.generated.ts";

export const AvengingGuyHittingTheMark = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "On a friendly Clashground entry, target opponent diminishes two.",
      trigger: { event: "enterPlay" },
      observer: { cardTypes: ["clashground"], controller: "friendly" },
      effects: [
        {
          type: "diminish",
          amount: 2,
          controller: "opponent",
          target: { type: "player", controller: "opponent", chosen: true },
        },
      ],
    },
    {
      kind: "triggered",
      text: "May return a Contender Weapon on a friendly Clashground departure.",
      trigger: { event: "leavesPlay" },
      observer: { cardTypes: ["clashground"], controller: "friendly" },
      optional: true,
      effects: [
        {
          type: "returnToHand",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            cardTypes: ["accessory"],
            subtypes: ["contender-weapon"],
            chosen: true,
          },
        },
      ],
    },
  ],
});
