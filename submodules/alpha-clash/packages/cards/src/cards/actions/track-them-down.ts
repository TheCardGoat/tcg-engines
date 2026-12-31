import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/track-them-down.generated.ts";

const clashes = { type: "card", zones: ["clash"], cardTypes: ["clash"] } as const;
export const TrackThemDown = defineCard(acPrintedCard, {
  targetDeclaration: { target: clashes, countX: true },
  effects: [
    { type: "engage", target: { type: "selected", selector: clashes } },
    {
      type: "conditional",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["contender"],
          controller: "friendly",
          cardTypes: ["contender"],
          affiliations: ["harbinger"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      then: [
        {
          type: "selectCards",
          min: 1,
          max: 1,
          target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
          prompt: "Ready a friendly Clash card",
          then: [{ type: "ready", target: { type: "selected" } }],
        },
      ],
    },
  ],
});
