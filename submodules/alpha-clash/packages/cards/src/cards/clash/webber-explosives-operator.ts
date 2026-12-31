//
// Webber, Explosives Operator (ac-ac4-135) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/webber-explosives-operator.generated.ts";

export const WebberExplosivesOperator = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may attach a Weapon you control with [Grenade] in its name to this card without paying its attach cost.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        {
          type: "attach",
          weapon: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            nameIncludes: "Grenade",
            zones: ["accessory"],
            chosen: true,
          },
        },
      ],
    },
  ],
});
