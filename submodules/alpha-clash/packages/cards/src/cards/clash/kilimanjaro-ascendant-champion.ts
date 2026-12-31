//
// Kilimanjaro, Ascendant Champion (ac-ac1-024) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kilimanjaro-ascendant-champion.generated.ts";

export const KilimanjaroAscendantChampion = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may discard any number of cards from your hand. For each card you discarded, target Clash card gets -0/-2 until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "chooseCount",
          controller: "friendly",
          max: {
            type: "count",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["hand"],
            },
          },
          prompt: "Discard any number of cards",
          then: [
            {
              type: "discard",
              controller: "friendly",
              amount: {
                type: "chosenCount",
              },
            },
            {
              type: "modifyStats",
              target: {
                type: "card",
                cardTypes: ["clash"],
                chosen: true,
              },
              attack: 0,
              defense: {
                type: "discardedCount",
                times: -2,
              },
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});
