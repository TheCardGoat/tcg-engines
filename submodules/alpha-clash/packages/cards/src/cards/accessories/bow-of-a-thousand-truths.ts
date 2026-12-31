//
// Bow of a Thousand Truths (ac-ac5-054) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/bow-of-a-thousand-truths.generated.ts";

export const BowOfAThousandTruths = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "This card can only be attached to an Avenging Guy Contender.",
    host: {
      type: "card",
      cardTypes: ["contender"],
      controller: "friendly",
      nameIncludes: "Avenging Guy",
    },
  },
  abilities: [
    {
      kind: "static",
      text: 'Attached Contender gets, "When this Contender becomes engaged, target Clash card gets -2/-0 until end of turn. If that target was distracted this turn, it gets -3/-0 instead."',
      condition: { type: "selfAttached" },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "When this Contender becomes engaged, reduce a Clash card's attack.",
          trigger: { event: "becomesEngaged" },
          effects: [
            {
              type: "chooseTarget",
              target: { type: "card", controller: "any", zones: ["clash"], cardTypes: ["clash"] },
              prompt: "Choose a Clash card",
              effects: [
                {
                  type: "conditional",
                  condition: { type: "targetDistractedThisTurn" },
                  then: [
                    {
                      type: "modifyStats",
                      target: { type: "card", controller: "any", zones: ["clash"], chosen: true },
                      attack: -3,
                      defense: 0,
                      duration: "endOfTurn",
                    },
                  ],
                  otherwise: [
                    {
                      type: "modifyStats",
                      target: { type: "card", controller: "any", zones: ["clash"], chosen: true },
                      attack: -2,
                      defense: 0,
                      duration: "endOfTurn",
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    },
    {
      kind: "triggered",
      text: "Whenever you play a card with [Arrow] in its name, draw a card.",
      trigger: { event: "cardPlayed" },
      observer: { controller: "friendly", nameIncludes: "Arrow" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
