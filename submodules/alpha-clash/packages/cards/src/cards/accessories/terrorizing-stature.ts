//
// Terrorizing Stature (ac-ac7-027) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/terrorizing-stature.generated.ts";

export const TerrorizingStature = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  symbols: ["sentinel"],
  abilities: [
    {
      kind: "activated",
      text:
        "Counter - Attack: Engage: You may Engage your Contender. If you do, " +
        "all Clash cards target opponent controls get -2/-0 until end of turn.",
      counter: "attack",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      effects: [
        {
          type: "optional",
          prompt: "Engage your Contender to give opposing Clash cards -2/-0 this turn?",
          cost: {
            kind: "engage",
            target: { type: "contender", controller: "friendly" },
          },
          effects: [
            {
              type: "modifyStats",
              target: {
                type: "card",
                controller: "opponent",
                cardTypes: ["clash"],
                zones: ["clash"],
              },
              attack: -2,
              defense: 0,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text:
        "When an opponent's Clash card is defeated, diminish a card. If the " +
        "diminished card was a (Discarded Symbol), your Contender gains one health.",
      trigger: {
        event: "defeated",
      },
      observer: {
        controller: "opponent",
        cardTypes: ["clash"],
      },
      effects: [{ type: "diminish", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text:
        "When a (Discarded Symbol) card is diminished this way, your " +
        "Contender gains one health.",
      trigger: {
        event: "diminished",
      },
      observer: {
        controller: "friendly",
        affiliations: ["discarded"],
      },
      effects: [
        {
          type: "gainHealth",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
