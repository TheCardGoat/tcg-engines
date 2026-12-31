import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/colonel-edwards-mastermind.generated.ts";
export const ColonelEdwardsMastermind = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may attach a Weapon costing three or less to a friendly Clash for free.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "optionalAttach",
          weapon: {
            type: "card",
            controller: "friendly",
            zones: ["accessory", "clash"],
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            costAtMost: 3,
          },
          host: {
            type: "declared",
            index: 0,
            optional: true,
            selector: {
              type: "card",
              controller: "friendly",
              zones: ["clash"],
              cardTypes: ["clash"],
            },
          },
        },
      ],
    },
    {
      kind: "static",
      text: "Earth Clash cards you control with non-token Weapons cannot take non-clash damage.",
      preventDamage: {
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          cardTypes: ["clash"],
          planets: ["Earth"],
          hasNonTokenWeapon: true,
        },
        damageType: "non-clash",
      },
    },
    {
      kind: "triggered",
      text: "Whenever a player returns a Clash from any Oblivion to play under their control, their Contender loses two health.",
      trigger: { event: "returnedFromOblivion" },
      observer: { controller: "any", cardTypes: ["clash"] },
      effects: [{ type: "loseHealth", controller: "eventSource", amount: 2 }],
    },
  ],
});
