import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sonoro-rhythmic-dynamo.generated.ts";
export const SonoroRhythmicDynamo = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may engage any number of Clash cards you control. The next Clash card you play this turn costs G less for each card engaged this way.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            cardTypes: ["clash"],
            status: "ready",
          },
          min: 0,
          max: {
            type: "count",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["clash"],
              cardTypes: ["clash"],
              status: "ready",
            },
          },
          then: [
            { type: "engage", target: { type: "selected", zones: ["clash"] } },
            {
              type: "nextCostReduction",
              controller: "friendly",
              amount: { type: "selectedCount" },
              color: "green",
              cardTypes: ["clash"],
              untilEndOfTurn: true,
            },
          ],
        },
      ],
    },
  ],
});
