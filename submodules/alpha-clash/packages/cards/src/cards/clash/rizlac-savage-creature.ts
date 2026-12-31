//
// Rizlac, Savage Creature (ac-ac4-017) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/rizlac-savage-creature.generated.ts";

export const RizlacSavageCreature = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  abilities: [],
});
