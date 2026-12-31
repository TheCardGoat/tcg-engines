import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/entropy-s-palace.generated.ts";
export const EntropySPalace = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Banish one or more different card types from your Oblivion, deal that much damage to target Clash (banishing it if defeated), then an opponent banishes that many Oblivion cards.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "selectCards",
          target: { type: "card", controller: "friendly", zones: ["oblivion"] },
          min: 1,
          max: 5,
          distinctTypes: true,
          then: [
            { type: "banish", target: { type: "selected", zones: ["oblivion"] } },
            {
              type: "dealDamage",
              target: {
                type: "card",
                controller: "any",
                zones: ["clash"],
                cardTypes: ["clash"],
                chosen: true,
              },
              amount: { type: "selectedCount" },
              damageType: "non-clash",
              banishDefeated: true,
            },
            {
              type: "playerChoice",
              controller: "opponent",
              effects: [
                {
                  type: "selectCards",
                  target: { type: "card", controller: "friendly", zones: ["oblivion"] },
                  min: 5,
                  max: { type: "selectedCount" },
                  then: [{ type: "banish", target: { type: "selected", zones: ["oblivion"] } }],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "When this Clashground leaves play, your Contender loses two health.",
      trigger: { event: "leavesPlay" },
      effects: [{ type: "loseHealth", controller: "friendly", amount: 2 }],
    },
  ],
});
