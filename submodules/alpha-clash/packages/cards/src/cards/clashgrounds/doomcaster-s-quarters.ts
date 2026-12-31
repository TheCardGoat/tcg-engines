import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/doomcaster-s-quarters.generated.ts";

export const DoomcasterSQuarters = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Alpha cards get +1 attack.",
      statMod: {
        target: { type: "card", zones: ["clash", "contender"], affiliations: ["alpha"] },
        attack: 1,
      },
    },
    {
      kind: "triggered",
      text: "When the Portal activates, Alpha cards gain Brutal 1 this turn.",
      trigger: { event: "portalActivated" },
      effects: [
        {
          type: "gainKeyword",
          target: { type: "card", zones: ["clash", "contender"], affiliations: ["alpha"] },
          keyword: "brutal",
          value: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
