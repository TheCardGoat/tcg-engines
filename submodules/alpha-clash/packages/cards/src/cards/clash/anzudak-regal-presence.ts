import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/anzudak-regal-presence.generated.ts";

export const AnzudakRegalPresence = defineCard(acPrintedCard, {
  keywords: ["enrage", "exclusive", "flight"],
  keywordValues: { enrage: 1 },
  abilities: [
    {
      kind: "static",
      text: "Friendly Anzudaks get +0/+1.",
      statMod: {
        target: {
          type: "card",
          zones: ["clash", "contender"],
          controller: "friendly",
          characterName: "Anzudak",
        },
        defense: 1,
      },
    },
    {
      kind: "activated",
      action: true,
      text: "Action: Engage target friendly Clashground to gain Daunting until the start of your next turn.",
      effects: [
        {
          type: "engage",
          target: { type: "card", zones: ["clashground"], controller: "friendly", chosen: true },
          thenIfEngaged: [
            {
              type: "gainKeyword",
              target: { type: "self" },
              keyword: "daunting",
              duration: "startOfGrantedNextTurn",
            },
          ],
        },
      ],
    },
  ],
});
