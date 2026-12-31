//
// Colonel Edwards (ac-ac1-008) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/colonel-edwards.generated.ts";

export const ColonelEdwards = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may reveal the top five cards of your deck. If you do, you may put a Weapon with an initial resource cost of three or less from among them into your Accessory Zone.",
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
            costAtMost: 3,
            zones: ["deck"],
          },
          destination: "accessoryZone",
          amount: 1,
        },
      ],
    },
  ],
});
