import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/progenitor-s-guard.generated.ts";

export const ProgenitorSGuard = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["savior"] }],
  effects: [
    {
      type: "selectCards",
      target: {
        type: "card",
        zones: ["accessory"],
        cardTypes: ["accessory"],
        subtypes: ["relic"],
        excludeKeywords: ["unrivaled"],
        controller: "friendly",
      },
      min: 1,
      max: 1,
      then: [
        { type: "addCounters", target: { type: "selected" }, counter: "collection", amount: 2 },
        { type: "empower", target: { type: "selected" }, relicBecomesClash: true },
      ],
    },
  ],
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "The Relic is also a 0/0 Clash card. Each Collection Counter gives it +1/+1.",
      statMod: {
        target: { type: "self" },
        attack: { perCounter: "collection" },
        defense: { perCounter: "collection" },
      },
    },
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "The holder returns to its owner's hand on Defeat.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "defeated" },
          text: "Trigger - Defeat: Return this card to hand.",
          effects: [{ type: "returnToHand", target: { type: "source", zones: ["clash"] } }],
        },
      },
    },
  ],
});
