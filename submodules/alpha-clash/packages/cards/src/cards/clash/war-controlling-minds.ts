//
// War, Controlling Minds (ac-ac2-108) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-controlling-minds.generated.ts";

export const WarControllingMinds = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: Target Clash card you don't control must obstruct this card if able.",
      trigger: {
        event: "attackDeclared",
      },
      effects: [
        {
          type: "requireObstruction",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
  ],
});
