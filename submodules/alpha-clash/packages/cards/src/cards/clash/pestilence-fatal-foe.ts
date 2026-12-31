//
// Pestilence, Fatal Foe (ac-ac2-032) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-fatal-foe.generated.ts";

export const PestilenceFatalFoe = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "All non-[Pestilence] Clash cards get -1/-1 until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
          },
          attack: -1,
          defense: -1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
