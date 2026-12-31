import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/iron-piston-symmetrically-tuned.generated.ts";

export const IronPistonSymmetricallyTuned = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "discoverResolved", firstThisTurn: true },
      observer: { controller: "friendly" },
      text: "On your first resolved Discover each turn, get +2/+0 until the end of the next clash.",
      effects: [
        {
          type: "modifyStats",
          target: { type: "self" },
          attack: 2,
          defense: 0,
          duration: "endOfNextClash",
        },
      ],
    },
    {
      kind: "triggered",
      trigger: { event: "diminished" },
      text: "Discover: Reveal the top card of a deck. If it is a Clash card, draw one.",
      effects: [
        {
          type: "chooseOne",
          prompt: "Reveal the top card of a deck",
          options: [
            {
              label: "Your deck",
              effects: [
                {
                  type: "revealTop",
                  controller: "friendly",
                  count: 1,
                  remainder: "topOfDeck",
                  bind: "revealed",
                },
              ],
            },
            {
              label: "Opponent's deck",
              effects: [
                {
                  type: "revealTop",
                  controller: "opponent",
                  count: 1,
                  remainder: "topOfDeck",
                  bind: "revealed",
                },
              ],
            },
          ],
        },
        {
          type: "conditional",
          condition: { type: "boundCardType", binding: "revealed", cardTypes: ["clash"] },
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
