//
// Eldralore (ac-ac6-073) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/eldralore.generated.ts";

export const Eldralore = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When you play a Basic Action for the first time each turn during your Primary Phase, all [Eldralore] Clash cards get +1/+1 until end of turn.",
      trigger: {
        event: "cardPlayed",
        cardType: "action",
        subtype: "basic",
        firstBasicActionThisTurn: true,
        duringPrimaryPhase: true,
      },
      observer: { controller: "friendly", cardTypes: ["action"], subtypes: ["basic"] },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "any",
            zones: ["clash"],
            cardTypes: ["clash"],
            planets: ["Eldralore"],
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "activated",
      text: "Engage: If you control a [Master Zephyrion] card, the next Basic Action you play this turn costs W less.",
      cost: { kind: "engage", target: { type: "self" } },
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          nameIncludes: "Master Zephyrion",
        },
        comparison: { operator: "gte", value: 1 },
      },
      effects: [
        {
          type: "nextCostReduction",
          controller: "friendly",
          amount: 1,
          color: "white",
          cardTypes: ["action"],
          actionSubtypes: ["basic"],
          untilEndOfTurn: true,
        },
      ],
    },
  ],
});
