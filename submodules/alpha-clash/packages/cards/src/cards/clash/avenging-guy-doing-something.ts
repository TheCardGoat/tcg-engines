//
// Avenging Guy, Doing Something (ac-ac3-034) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avenging-guy-doing-something.generated.ts";

export const AvengingGuyDoingSomething = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Search your deck for a Weapon card with [Whistler] in its name, put it into your Accessory Zone, then shuffle your deck.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            nameIncludes: "Whistler",
            zones: ["deck"],
          },
          destination: "accessoryZone",
          amount: 1,
        },
      ],
    },
  ],
});
