import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-lustrous-force.generated.ts";
export const ShadowlightLustrousForce = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Enter: Target friendly Clash cannot be obstructed by Alpha Clash cards until turn end.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
          effects: [
            {
              type: "grantAbility",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
                chosen: true,
              },
              duration: "endOfTurn",
              ability: {
                kind: "static",
                text: "Cannot be obstructed by Alpha Clash cards.",
                obstructionGuard: { target: { type: "self" }, restrictAffiliations: ["alpha"] },
              },
            },
          ],
        },
      ],
    },
  ],
});
