//
// Alchemical Smoke Screen (ac-ac6-161) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/alchemical-smoke-screen.generated.ts";

export const AlchemicalSmokeScreen = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: 'Attached card gets +1/+0 and, "Before this card deals clash damage, the defending Contender or Clash cards get -0/-1 until the end of the clash".',
      statMod: {
        target: { type: "self" },
        attack: 1,
        defense: 0,
      },
    },
    {
      kind: "triggered",
      text: "Discover: Target player diminishes one card and you may diminish one card.",
      trigger: { event: "diminished" },
      effects: [
        {
          type: "chooseOne",
          prompt: "Target player diminishes one card",
          options: [
            {
              label: "An opponent diminishes one",
              effects: [{ type: "diminish", controller: "opponent", amount: 1 }],
            },
            {
              label: "You diminish one",
              effects: [{ type: "diminish", controller: "friendly", amount: 1 }],
            },
          ],
        },
        {
          type: "optional",
          prompt: "Diminish one card?",
          effects: [{ type: "diminish", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
