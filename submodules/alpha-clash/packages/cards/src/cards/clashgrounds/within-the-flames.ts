import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/within-the-flames.generated.ts";

const each = { type: "card", zones: ["clash"], cardTypes: ["clash"] } as const;
export const WithinTheFlames = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may draw if this replaced an opposing Clashground.",
      trigger: { event: "enterPlay", replacedOpposingClashground: true },
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "static",
      text: "All Clash cards get +1/+0 and Close Combat and go to the bottom of their owner's deck on Defeat.",
      statMod: { target: each, attack: 1 },
      grantKeyword: { target: each, keyword: "close-combat" },
      grantAbility: {
        target: each,
        ability: {
          kind: "triggered",
          text: "Trigger - Defeat: Put this on the bottom of its owner's deck.",
          trigger: { event: "defeated" },
          effects: [{ type: "returnToDeckBottom", target: { type: "source", zones: ["clash"] } }],
        },
      },
    },
    {
      kind: "static",
      text: "Contenders with a Clash card cannot be attacked.",
      protectContendersWithClash: true,
    },
  ],
});
