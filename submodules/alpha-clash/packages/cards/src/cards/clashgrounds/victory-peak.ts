//
// Victory Peak (ac-ac3-059) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/victory-peak.generated.ts";

export const VictoryPeak = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: 'Clash cards get, "Trigger - Victory: Your Contender gains one health."',
      grantAbility: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
        },
        ability: {
          kind: "triggered",
          text: "Your Contender gains one health.",
          trigger: {
            event: "victory",
          },
          effects: [
            {
              type: "gainHealth",
              controller: "friendly",
              amount: 1,
            },
          ],
        },
      },
    },
  ],
});
