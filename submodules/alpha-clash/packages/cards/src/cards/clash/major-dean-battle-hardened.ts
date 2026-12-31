import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/major-dean-battle-hardened.generated.ts";

export const MajorDeanBattleHardened = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "May ready and get +1/+1 on the opponent's Portal activation.",
      trigger: { event: "portalActivated" },
      observer: { controller: "opponent" },
      optional: true,
      effects: [
        { type: "ready", target: { type: "self" } },
        {
          type: "modifyStats",
          target: { type: "self" },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
