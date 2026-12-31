import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/angelic-domain.generated.ts";

export const AngelicDomain = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Target Clash card gets Flight until end of turn.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "gainKeyword",
          target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
          keyword: "flight",
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "static",
      text: "Cards lose and cannot gain Interception.",
      stripKeyword: { keyword: "interception", target: { type: "card", controller: "any" } },
    },
    {
      kind: "static",
      text: "Cards with Flight get +2/+0.",
      statMod: { target: { type: "card", keywords: ["flight"], controller: "any" }, attack: 2 },
    },
  ],
});
