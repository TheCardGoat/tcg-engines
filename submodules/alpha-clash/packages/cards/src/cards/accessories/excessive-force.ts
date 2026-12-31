//
// Excessive Force (ac-ac7-068) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/excessive-force.generated.ts";

export const ExcessiveForce = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: 'Attached card gets Brutal 1, +2/+0, and, "When this Contender is dealt damage, diminish X cards where X is equal to the amount of health lost."',
      statMod: { target: { type: "self" }, attack: 2, defense: 0 },
    },
    {
      kind: "static",
      text: "Attached card gets Brutal 1.",
      grantKeyword: { target: { type: "self" }, keyword: "brutal", value: 1 },
    },
    {
      kind: "static",
      text: 'Attached card gets, "When this Contender is dealt damage, diminish X cards where X is equal to the amount of health lost."',
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "When this Contender is dealt damage, diminish X cards where X is equal to the amount of health lost.",
          trigger: { event: "contenderDamaged" },
          effects: [{ type: "diminish", controller: "friendly", amount: { type: "eventAmount" } }],
        },
      },
    },
    {
      kind: "triggered",
      text: "At the end of your turn, detach this card.",
      trigger: { event: "endOfTurn" },
      effects: [{ type: "detach", target: { type: "source" } }],
    },
  ],
});
