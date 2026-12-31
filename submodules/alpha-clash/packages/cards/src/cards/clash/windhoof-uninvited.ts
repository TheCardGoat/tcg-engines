import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof-uninvited.generated.ts";

export const WindhoofUninvited = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  abilities: [
    {
      kind: "triggered",
      text: "Temper a Weapon when you first play an Arrow this turn.",
      trigger: { event: "cardPlayed" },
      observer: { controller: "friendly", nameIncludes: "Arrow" },
      condition: {
        type: "playedNameThisTurn",
        name: "Arrow",
        includes: true,
        comparison: { operator: "eq", value: 1 },
      },
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            zones: ["clash", "accessory"],
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon", "contender-weapon"],
          },
          min: 0,
          max: 1,
          then: [
            { type: "addCounters", target: { type: "selected" }, counter: "temper", amount: 1 },
          ],
        },
      ],
    },
  ],
});
