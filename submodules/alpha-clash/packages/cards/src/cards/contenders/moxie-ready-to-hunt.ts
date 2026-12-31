import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/moxie-ready-to-hunt.generated.ts";

export const MoxieReadyToHunt = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Friendly Alpha Hunters can hold multiple Weapons.",
      healthThreshold: 30,
      clashWeaponLimit: "unlimited",
      clashWeaponLimitTarget: {
        type: "card",
        zones: ["clash"],
        cardTypes: ["clash"],
        controller: "friendly",
        affiliations: ["alpha-hunter"],
      },
    },
    {
      kind: "activated",
      text: "Attach a Weapon to a friendly Alpha Hunter for free.",
      phase: "primary",
      oncePerTurn: true,
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 10 },
      },
      effects: [
        {
          type: "optionalAttach",
          weapon: {
            type: "card",
            controller: "friendly",
            zones: ["accessory", "clash"],
            cardTypes: ["accessory"],
          },
          host: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            cardTypes: ["clash"],
            affiliations: ["alpha-hunter"],
          },
        },
      ],
    },
  ],
});
