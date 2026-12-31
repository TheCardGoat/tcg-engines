//
// Magnate, Battle Ready (ac-ac3-036) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-battle-ready.generated.ts";

export const MagnateBattleReady = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Victory: Reveal the top card. Take a non-Clash card; otherwise you may bottom it.",
      trigger: { event: "victory" },
      effects: [
        {
          type: "revealTop",
          controller: "friendly",
          count: 1,
          bind: "revealed",
          remainder: "topOfDeck",
        },
        {
          type: "conditional",
          condition: { type: "boundCardType", binding: "revealed", cardTypes: ["clash"] },
          then: [
            {
              type: "optional",
              prompt: "Put the revealed Clash card on the bottom?",
              effects: [
                {
                  type: "tutor",
                  controller: "friendly",
                  target: { type: "bound", binding: "revealed" },
                  destination: "bottomOfDeck",
                },
              ],
            },
          ],
          otherwise: [
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "bound", binding: "revealed" },
              destination: "hand",
            },
          ],
        },
      ],
    },
  ],
});
