//
// Conquest, the Victorious (ac-ac2-060) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-the-victorious.generated.ts";

export const ConquestTheVictorious = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Engage target Clash card you don't control.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "engage",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "triggered",
      text: "Another target Clash card you control gets +1/+0 until end of turn.",
      trigger: {
        event: "victory",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            excludeSelf: true,
            chosen: true,
          },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
