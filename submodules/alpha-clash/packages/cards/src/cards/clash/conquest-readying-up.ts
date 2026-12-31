//
// Conquest, Readying Up (ac-ac4-070) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-readying-up.generated.ts";

export const ConquestReadyingUp = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Ready another target Clash card you control.",
      trigger: {
        event: "victory",
      },
      oncePerTurn: true,
      effects: [
        {
          type: "ready",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            excludeSelf: true,
            chosen: true,
          },
        },
      ],
    },
  ],
});
