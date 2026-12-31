//
// Stonecleaver Axe (ac-ac6-031) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/stonecleaver-axe.generated.ts";

export const StonecleaverAxe = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  attachRestriction: {
    text: "Only Thragor.",
    host: {
      type: "card",
      zones: ["contender"],
      cardTypes: ["contender"],
      characterName: "Thragor",
    },
  },
  conditionalAttachCost: {
    payForDiscount: {
      color: "black",
      pips: 2,
      cost: {
        kind: "send",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          zones: ["clash"],
          characterName: "Thragor",
        },
      },
    },
  },
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Attached Thragor gets an attack trigger.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "attackDeclared" },
          text: "Gain two attack this clash and, if you have no Clash cards, Torment this turn.",
          effects: [
            { type: "modifyStats", target: { type: "source" }, attack: 2, duration: "endOfClash" },
            {
              type: "conditional",
              condition: {
                type: "cardCount",
                target: {
                  type: "card",
                  controller: "friendly",
                  zones: ["clash"],
                  cardTypes: ["clash"],
                },
                comparison: { operator: "eq", value: 0 },
              },
              then: [
                {
                  type: "gainKeyword",
                  target: { type: "source" },
                  keyword: "torment",
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      },
    },
    {
      kind: "triggered",
      condition: { type: "selfAttached" },
      text: "At the start of your turn, detach this or lose two health.",
      trigger: { event: "startOfTurn" },
      effects: [
        {
          type: "chooseOne",
          prompt: "Detach Stonecleaver Axe?",
          options: [
            { label: "Detach", effects: [{ type: "detach", target: { type: "source" } }] },
            {
              label: "Keep attached and lose 2 health",
              effects: [{ type: "loseHealth", controller: "friendly", amount: 2 }],
            },
          ],
        },
      ],
    },
  ],
});
