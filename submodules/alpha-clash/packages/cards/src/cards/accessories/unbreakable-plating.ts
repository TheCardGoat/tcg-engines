//
// Unbreakable Plating (ac-ac7-033) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/unbreakable-plating.generated.ts";

export const UnbreakablePlating = defineCard(acPrintedCard, {
  symbols: ["sentinel"],
  abilities: [
    {
      kind: "static",
      text: 'Attached card gets +1/+0 and, "Trigger - Victory: If the defeated card had a Weapon attached, send that Weapon to Oblivion".',
      statMod: {
        target: { type: "self" },
        attack: 1,
        defense: 0,
      },
    },
    {
      kind: "static",
      text: 'Attached card gets, "Trigger - Victory: If the defeated card had a Weapon attached, send that Weapon to Oblivion".',
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Trigger - Victory: If the defeated card had a Weapon attached, send that Weapon to Oblivion.",
          trigger: { event: "victory" },
          effects: [{ type: "sendToOblivion", target: { type: "eventWeapons" } }],
        },
      },
    },
    {
      kind: "triggered",
      text: "Trigger - Enter: Send a non-token Clash card you control to Oblivion. If you do, Temper this.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nonToken: true,
            chosen: true,
          },
        },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "optional",
              prompt: "Temper this Weapon?",
              effects: [
                { type: "addCounters", target: { type: "source" }, counter: "temper", amount: 1 },
              ],
            },
          ],
        },
      ],
    },
  ],
});
