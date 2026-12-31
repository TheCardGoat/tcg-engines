import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/percival-s-response-team.generated.ts";
import { fewerCardsInHand, theirRelics } from "../../authoring/nexus.ts";
export const PercivalSResponseTeam = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: +1/+0 per defending Relic. If your hand is smaller, this gets Breakthrough.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "modifyStats",
          attack: { type: "count", target: theirRelics },
          target: { type: "self" },
          duration: "endOfClash",
        },
        {
          type: "conditional",
          condition: fewerCardsInHand,
          then: [
            {
              type: "gainKeyword",
              target: { type: "self" },
              keyword: "breakthrough",
              duration: "endOfClash",
            },
          ],
        },
      ],
    },
  ],
});
