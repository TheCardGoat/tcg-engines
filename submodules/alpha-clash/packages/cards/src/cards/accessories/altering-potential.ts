//
// Altering Potential (ac-ac4-078) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/altering-potential.generated.ts";

export const AlteringPotential = defineCard(acPrintedCard, {
  abilities: [
    // "You may engage this card. If you do, choose one": declining skips
    // everything; accepting engages the relic and opens the pick. X is the
    // live per-turn Clash play count (rule 107.3-style X).
    {
      kind: "triggered",
      text: "Whenever you play an [Alpha symbol] Clash card you may engage this card. If you do, choose one — Clash cards you control get +X/+0 until end of turn, where X is equal to the number of Clash cards you've played this turn. Clash cards you don't control get -X/-0 until end of turn, where X is equal to the number of Clash cards you've played this turn.",
      trigger: { event: "cardPlayed" },
      observer: { controller: "friendly", affiliations: ["alpha"], cardTypes: ["clash"] },
      effects: [
        {
          type: "optional",
          prompt: "Engage Altering Potential?",
          effects: [
            { type: "engage", target: { type: "self" } },
            {
              type: "chooseOne",
              prompt: "Choose one",
              options: [
                {
                  label: "Your Clash cards get +X/+0",
                  effects: [
                    {
                      type: "modifyStats",
                      target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
                      attack: { type: "playedThisTurn", cardType: "clash" },
                      defense: 0,
                      duration: "endOfTurn",
                    },
                  ],
                },
                {
                  label: "Opponents' Clash cards get -X/-0",
                  effects: [
                    {
                      type: "modifyStats",
                      target: { type: "card", controller: "opponent", cardTypes: ["clash"] },
                      attack: { type: "playedThisTurn", cardType: "clash" },
                      defense: 0,
                      duration: "endOfTurn",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
