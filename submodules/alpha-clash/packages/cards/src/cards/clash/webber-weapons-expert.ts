//
// Webber, Weapons Expert (ac-ac1-007) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/webber-weapons-expert.generated.ts";

export const WebberWeaponsExpert = defineCard(acPrintedCard, {
  abilities: [
    // A free activation with two declared targets: the Weapon, then the
    // (Alpha Hunter symbol) host (rule 113.6b).
    {
      kind: "activated",
      text: "You may attach a Weapon in your Accessory Zone to an (Alpha Hunter symbol) Clash card you control without paying that Weapon's attach cost.",
      effects: [
        {
          type: "attach",
          weapon: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            zones: ["accessory"],
            chosen: true,
          },
          host: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            affiliations: ["alpha-hunter"],
            chosen: true,
          },
        },
      ],
    },
  ],
});
