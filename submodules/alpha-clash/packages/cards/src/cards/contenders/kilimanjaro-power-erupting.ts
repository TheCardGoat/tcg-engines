import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/kilimanjaro-power-erupting.generated.ts";

export const KilimanjaroPowerErupting = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: You may draw and discard; if a Clash was discarded, get +1/+0 this clash.",
      healthThreshold: 25,
      trigger: { event: "attackDeclared" },
      optional: true,
      effects: [
        { type: "draw", controller: "friendly", amount: 1 },
        { type: "discard", controller: "friendly", amount: 1, bind: "discarded" },
        {
          type: "conditional",
          condition: { type: "boundCardType", binding: "discarded", cardTypes: ["clash"] },
          then: [
            { type: "modifyStats", target: { type: "self" }, attack: 1, duration: "endOfClash" },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Magnitude 10: At your turn start, gain one health.",
      healthThreshold: 15,
      trigger: { event: "startOfTurn" },
      condition: { type: "magnitudeAtLeast", value: 10 },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Magnitude 15: At your turn start, you may draw one.",
      healthThreshold: 15,
      trigger: { event: "startOfTurn" },
      condition: { type: "magnitudeAtLeast", value: 15 },
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Magnitude 20: At your turn start, friendly black Alpha Clash cards get +1/+1.",
      healthThreshold: 15,
      trigger: { event: "startOfTurn" },
      condition: { type: "magnitudeAtLeast", value: 20 },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            cardTypes: ["clash"],
            colors: ["black"],
            affiliations: ["alpha"],
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
