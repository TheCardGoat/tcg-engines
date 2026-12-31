//
// Machina, Master of Metal (ac-ac3-121) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/machina-master-of-metal.generated.ts";

export const MachinaMasterOfMetal = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "This card gets +X/+0, where X is equal to half the number of non-Trap Accessories you control, rounded down.",
      statMod: {
        target: {
          type: "self",
        },
        attack: {
          type: "count",
          times: 0.5,
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            excludeSubtypes: ["trap"],
            zones: ["accessory"],
          },
        },
      },
    },
  ],
});
