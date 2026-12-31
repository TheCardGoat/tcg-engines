//
// Zenithal Temple (ac-ac5-064) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/zenithal-temple.generated.ts";

export const ZenithalTemple = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may put a Weapon with an initial resource cost of two or less from the top of your deck into your Accessory Zone.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            costAtMost: 2,
            zones: ["deck"],
          },
          destination: "accessoryZone",
          amount: 1,
        },
      ],
    },
  ],
});
