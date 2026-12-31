//
// Shrapnel (ac-st2-009) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/shrapnel.generated.ts";

export const Shrapnel = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Deal one damage to target Clash card.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", controller: "any", cardTypes: ["clash"] },
          prompt: "Deal one damage to target Clash card",
          effects: [
            {
              type: "dealDamage",
              target: { type: "card", controller: "any", cardTypes: ["clash"], chosen: true },
              amount: 1,
              damageType: "non-clash",
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "When this card leaves play, deal one damage to target Contender.",
      trigger: { event: "leavesPlay" },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "contender", controller: "any" },
          prompt: "Deal one damage to target Contender",
          effects: [
            {
              type: "dealDamage",
              target: { type: "contender", controller: "any", chosen: true },
              amount: 1,
              damageType: "non-clash",
            },
          ],
        },
      ],
    },
  ],
});
