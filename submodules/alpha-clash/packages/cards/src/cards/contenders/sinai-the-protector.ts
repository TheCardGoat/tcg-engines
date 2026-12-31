import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/sinai-the-protector.generated.ts";

import { createNanoshield, nanoshields } from "../../authoring/tokens.ts";
export const SinaiTheProtector = defineCard(acPrintedCard, {
  symbols: ["savior"],
  openingEffects: [createNanoshield],
  abilities: [
    {
      kind: "triggered",
      text: "When one of your Mecha Drailia Clash cards enters, you may engage to offer a Nanoshield and ready that Clash at turn end.",
      healthThreshold: 20,
      trigger: { event: "enterPlay" },
      observer: { controller: "friendly", cardTypes: ["clash"], planets: ["Mecha Drailia"] },
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "optionalAttach",
          weapon: nanoshields,
          host: { type: "eventCard", zones: ["clash"] },
        },
        { type: "readyAtEndOfTurn", target: { type: "eventCard", zones: ["clash"] } },
      ],
    },
    {
      kind: "triggered",
      text: "Draw after the first time your Accessory effect prevents damage each turn.",
      trigger: { event: "firstAccessoryPrevention" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "static",
      healthThreshold: 10,
      text: "Clash cards with a Nanoshield get Safeguard.",
      grantKeyword: {
        keyword: "safeguard",
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          attachedTokenWeaponName: "Nanoshield",
        },
      },
    },
  ],
});
