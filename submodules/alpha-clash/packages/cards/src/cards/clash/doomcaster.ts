import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster.generated.ts";

export const Doomcaster = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Gain Brutal 1 for the turn when the Portal activates.",
      trigger: { event: "portalActivated" },
      effects: [
        {
          type: "gainKeyword",
          target: { type: "self" },
          keyword: "brutal",
          value: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
