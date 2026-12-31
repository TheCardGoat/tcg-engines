//
// Machina, Scrap Blaster (ac-ac3-122) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/machina-scrap-blaster.generated.ts";

export const MachinaScrapBlaster = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "During your Primary Phase, you may engage this card. If you do, send target non-Trap Accessory you control to Oblivion. Then deal X damage to target Contender or Clash card, where X is equal to that Accessory's initial resource cost plus one.",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            excludeSubtypes: ["trap"],
            chosen: true,
          },
          bind: "scrapped",
        },
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["contender", "clash"],
            chosen: true,
          },
          amount: {
            type: "boundProperty",
            binding: "scrapped",
            property: "resourceCostTotal",
            plus: 1,
          },
          damageType: "non-clash",
        },
      ],
    },
  ],
});
