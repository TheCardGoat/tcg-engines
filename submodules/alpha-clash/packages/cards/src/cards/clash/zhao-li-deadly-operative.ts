import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/zhao-li-deadly-operative.generated.ts";

export const ZhaoLiDeadlyOperative = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "With a Cao Ling Clash in play attach a Weapon for free to a friendly Rogue.",
      trigger: { event: "enterPlay" },
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          characterName: "Cao Ling",
        },
        comparison: { operator: "gte", value: 1 },
      },
      effects: [
        {
          type: "optionalAttach",
          weapon: {
            type: "card",
            zones: ["accessory"],
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            unattached: true,
          },
          host: {
            type: "card",
            zones: ["clash"],
            controller: "friendly",
            cardTypes: ["clash"],
            affiliations: ["rogue"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "static",
      text: "Armed Cao Ling Clash cards have +1 attack.",
      statMod: {
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          characterName: "Cao Ling",
          hasAttachedWeapon: true,
        },
        attack: 1,
      },
    },
  ],
});
