//
// Conquest, Forceful Brute (ac-ac3-066) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-forceful-brute.generated.ts";

export const ConquestForcefulBrute = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever an opposing Clash becomes engaged by your effect, friendly Clash cards get +1/+1 until turn end.",
      trigger: { event: "becomesEngaged", byControlledEffect: true },
      observer: { controller: "opponent", cardTypes: ["clash"] },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
