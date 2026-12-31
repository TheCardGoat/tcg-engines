import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/weapon-s-depot.generated.ts";
export const WeaponSDepot = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Enter: Return up to one target Weapon from your Oblivion to your Accessory Zone.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            zones: ["oblivion"],
          },
          effects: [
            {
              type: "tutor",
              controller: "friendly",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["accessory"],
                subtypes: ["weapon"],
                zones: ["oblivion"],
                chosen: true,
              },
              destination: "accessoryZone",
              amount: 1,
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "If Portal is closed, Alpha Hunter Clash cards get Interception.",
      condition: { type: "portal", open: false },
      grantKeyword: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          zones: ["clash"],
          affiliations: ["alpha-hunter"],
        },
        keyword: "interception",
      },
    },
    {
      kind: "static",
      text: "You may pay Weapon attach costs with black resources in place of the indicated color.",
      attachPaymentColor: "black",
    },
  ],
});
