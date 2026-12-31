import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/master-zephyrion-gripping-reality.generated.ts";

export const MasterZephyrionGrippingReality = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Challenge: The next attach cost you pay this turn costs WW less.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [{ type: "nextAttachCostReduction", color: "white", amount: 2 }],
    },
    {
      kind: "triggered",
      text: "Trigger - Defeat: You may Temper an attached Weapon.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "selectCards",
          min: 0,
          max: 1,
          target: {
            type: "card",
            zones: ["accessory", "clash"],
            cardTypes: ["accessory"],
            subtypes: ["weapon", "contender-weapon"],
            attachedTo: { type: "self" },
          },
          then: [
            { type: "addCounters", target: { type: "selected" }, amount: 1, counter: "temper" },
          ],
        },
      ],
    },
  ],
});
