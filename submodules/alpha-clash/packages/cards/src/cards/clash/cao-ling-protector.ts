import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cao-ling-protector.generated.ts";

export const CaoLingProtector = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Add one attack per opposing face-down Accessory Zone card.",
      statMod: {
        target: { type: "self" },
        attack: {
          type: "count",
          target: { type: "card", controller: "opponent", zones: ["accessory"], faceDown: true },
        },
      },
    },
    {
      kind: "static",
      text: "Gain Safeguard while the Portal is open.",
      condition: { type: "portal", open: true },
      grantKeyword: { target: { type: "self" }, keyword: "safeguard" },
    },
    {
      kind: "static",
      text: "Friendly Clash Buffs cannot target this card.",
      targetGuard: { target: { type: "source" }, friendlyClashBuffsOnly: true },
    },
  ],
});
