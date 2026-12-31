//
// Gearwin, Assignment Deployed (ac-ac7-150) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/gearwin-assignment-deployed.generated.ts";

export const GearwinAssignmentDeployed = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Cards you control with Weapons attached get Restore 1.",
      grantKeyword: {
        target: { type: "card", controller: "friendly", hasAttachedWeapon: true },
        keyword: "restore",
        value: 1,
      },
    },
    {
      kind: "triggered",
      text: "Trigger - Attach: If the attached Weapon is Tempered, you may draw a card. Otherwise, Temper it.",
      trigger: { event: "attached" },
      effects: [
        {
          type: "conditional",
          condition: { type: "eventCardHasCounter", counter: "temper" },
          then: [
            {
              type: "optional",
              prompt: "Draw a card?",
              effects: [{ type: "draw", controller: "friendly", amount: 1 }],
            },
          ],
          otherwise: [
            {
              type: "optional",
              prompt: "Temper this Weapon?",
              effects: [
                {
                  type: "addCounters",
                  target: { type: "eventCard" },
                  counter: "temper",
                  amount: 1,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Discover: Temper target Weapon you control.",
      trigger: { event: "diminished" },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
          },
          prompt: "Temper target Weapon you control",
          effects: [
            {
              type: "addCounters",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["accessory"],
                subtypes: ["weapon"],
                chosen: true,
              },
              counter: "temper",
              amount: 1,
            },
          ],
        },
      ],
    },
  ],
});
