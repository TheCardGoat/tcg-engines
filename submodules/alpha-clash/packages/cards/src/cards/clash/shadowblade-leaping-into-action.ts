import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-leaping-into-action.generated.ts";
const marked = {
  type: "card",
  zones: ["contender", "accessory", "clash", "clashground"],
  controller: "opponent",
  hasCounter: "bounty",
} as const;
const penalty = { perCounter: "bounty", times: -1 } as const;
export const ShadowbladeLeapingIntoAction = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  selfCostReduction: {
    pips: {
      blue: {
        type: "count",
        target: {
          type: "card",
          zones: ["clash"],
          controller: "opponent",
          cardTypes: ["clash"],
          status: "ready",
        },
      },
    },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Ambush: At the end of an opponent's turn you may play this card.",
      trigger: { event: "endOfTurn", opponentTurn: true },
      condition: { type: "setAmbush" },
      recheckConditionOnResolution: true,
      effects: [{ type: "playClashFromAmbush", target: { type: "source" } }],
    },
    {
      kind: "static",
      text: "Opposing cards with Bounty get Daunting and -1/-1 per Bounty Counter.",
      statMod: { target: marked, attack: penalty, defense: penalty },
      grantKeyword: { target: marked, keyword: "daunting" },
    },
  ],
});
