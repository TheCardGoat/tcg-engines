//
// Clarity's Warhammer (ac-ac5-149) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/clarity-s-warhammer.generated.ts";

export const ClaritySWarhammer = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  attachRestriction: {
    text: "Only a Rogue Clash card.",
    host: { type: "card", zones: ["clash"], cardTypes: ["clash"], affiliations: ["rogue"] },
  },
  conditionalAttachCost: {
    requiredPayment: {
      kind: "send",
      target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
      oncePerTurn: true,
    },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Target Contender gains four health.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "gainHealth",
          controller: "any",
          amount: 4,
          target: {
            type: "declared",
            index: 0,
            selector: { type: "contender", controller: "any" },
          },
        },
      ],
    },
    {
      kind: "static",
      text: "Give the attached Clash card an Attack trigger.",
      condition: { type: "selfAttached" },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Get +2/+2. Offer the next Action at zero if this deals Clash damage to the opponent, and ready at end of turn.",
          trigger: { event: "attackDeclared" },
          effects: [
            {
              type: "modifyStats",
              attack: 2,
              defense: 2,
              target: { type: "self" },
              duration: "endOfTurn",
            },
            {
              type: "watchClashDamageToContender",
              target: { type: "self" },
              duration: "endOfTurn",
              effects: [
                {
                  type: "nextCostReduction",
                  controller: "friendly",
                  cardTypes: ["action"],
                  amount: 0,
                  untilEndOfTurn: true,
                  playAtZero: true,
                },
              ],
            },
            { type: "readyAtEndOfTurn", target: { type: "self" } },
          ],
        },
      },
    },
    {
      kind: "triggered",
      text: "Shuffle this into your deck from Oblivion.",
      trigger: { event: "putIntoOblivion" },
      condition: { type: "selfInZone", zone: "oblivion" },
      effects: [{ type: "shuffleIntoOwnerDecks", target: { type: "source", zones: ["oblivion"] } }],
    },
  ],
});
