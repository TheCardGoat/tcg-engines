import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/daunting-revelation.generated.ts";

export const DauntingRevelation = defineCard(acPrintedCard, {
  effects: [
    {
      type: "revealTopPickGroups",
      count: 5,
      groups: [
        {
          label: "Discarded",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["deck"],
            cardTypes: ["clash"],
            affiliations: ["discarded"],
            costAtMost: 3,
          },
        },
        {
          label: "Harbinger",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["deck"],
            cardTypes: ["clash"],
            affiliations: ["harbinger"],
            costAtMost: 3,
          },
        },
      ],
      enterEngagedIf: { type: "portal", open: false },
    },
  ],
});
