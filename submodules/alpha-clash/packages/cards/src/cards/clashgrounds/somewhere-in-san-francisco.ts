//
// Somewhere in San Francisco (ac-ac2-100) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/somewhere-in-san-francisco.generated.ts";

export const SomewhereInSanFrancisco = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Contenders get +1/+0.",
      statMod: {
        target: {
          type: "contender",
          controller: "any",
        },
        attack: 1,
      },
    },
    {
      kind: "triggered",
      text: "When this card leaves play, you draw one card.",
      trigger: {
        event: "leavesPlay",
      },
      effects: [
        {
          type: "draw",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
