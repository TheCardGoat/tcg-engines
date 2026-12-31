import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/explosive-arrow.generated.ts";

export const ExplosiveArrow = defineCard(acPrintedCard, {
  playCondition: {
    text: "Control a Weapon.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        zones: ["clash", "accessory"],
        controller: "friendly",
        cardTypes: ["accessory"],
        subtypes: ["weapon", "contender-weapon"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "empower",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
  abilities: [
    {
      kind: "static",
      text: "The attached card loses and cannot gain keywords.",
      suppressHostKeywords: true,
    },
    {
      kind: "triggered",
      trigger: { event: "defeated" },
      observer: { cardTypes: ["clash"] },
      condition: { type: "eventCardIsHost" },
      optional: true,
      cost: { kind: "resources", cost: { total: 1, pips: { white: 1 } } },
      text: "When the attached card is defeated, pay W to return this to hand.",
      effects: [{ type: "endEmpowerment", destination: "hand" }],
    },
  ],
});
