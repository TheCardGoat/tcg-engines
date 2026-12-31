//
// Tempestwrath (ac-ac7-032) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/tempestwrath.generated.ts";

export const Tempestwrath = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["sentinel"] }],
  abilities: [
    {
      kind: "static",
      text: "Give the host +1/+2 and a Challenge trigger.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1, defense: 2 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Target opponent diminishes one, then puts it on the bottom of their deck.",
          trigger: { event: "dealtClashDamageToContender" },
          effects: [
            {
              type: "diminish",
              amount: 1,
              bind: "diminished",
              controller: "opponent",
              target: { type: "player", controller: "opponent", chosen: true },
            },
            { type: "returnToDeckBottom", target: { type: "bound", binding: "diminished" } },
          ],
        },
      },
    },
  ],
});
