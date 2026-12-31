//
// LINN, the Nanite Warrior (ac-ac1-060) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/linn-the-nanite-warrior.generated.ts";

export const LinnTheNaniteWarrior = defineCard(acPrintedCard, {
  keywords: ["close-combat", "interception"],
  abilities: [],
});
