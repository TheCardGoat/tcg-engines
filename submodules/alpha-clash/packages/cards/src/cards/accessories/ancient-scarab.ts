//
// Ancient Scarab (ac-ac7-128) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/ancient-scarab.generated.ts";

export const AncientScarab = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Portal: Put a Scarab Counter on target Clash card you don't control.",
      trigger: {
        event: "portalActivated",
      },
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            zones: ["clash"],
          },
          prompt: "Put a Scarab Counter on target Clash card you don't control",
          effects: [
            {
              type: "addCounters",
              target: {
                type: "card",
                controller: "opponent",
                cardTypes: ["clash"],
                zones: ["clash"],
                chosen: true,
              },
              counter: "scarab",
              amount: 1,
            },
          ],
        },
      ],
    },
  ],
});
