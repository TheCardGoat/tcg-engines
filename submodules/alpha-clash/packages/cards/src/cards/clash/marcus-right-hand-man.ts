import { ILLICIT_GOODS } from "../../authoring/tokens.ts";
import { outnumbered } from "../../authoring/nexus.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/marcus-right-hand-man.generated.ts";

export const MarcusRightHandMan = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Each player creates an Illicit Goods.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "createTokens", token: ILLICIT_GOODS, controller: "any", amount: 1 }],
    },
    {
      kind: "static",
      text: "Gain Close Combat when outnumbered in Accessories.",
      condition: outnumbered,
      grantKeyword: { target: { type: "self" }, keyword: "close-combat" },
    },
    {
      kind: "triggered",
      text: "On Victory, send a cheap non-Trap Accessory away to damage its controller.",
      trigger: { event: "victory" },
      optional: true,
      effects: [
        {
          type: "sendToOblivion",
          bindController: "old-owner",
          target: {
            type: "card",
            cardTypes: ["accessory"],
            zones: ["clash", "accessory"],
            excludeSubtypes: ["trap"],
            costAtMost: 2,
            chosen: true,
          },
        },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "dealDamage",
              amount: 2,
              damageType: "non-clash",
              target: { type: "boundContender", controllerBinding: "old-owner" },
            },
          ],
        },
      ],
    },
  ],
});
