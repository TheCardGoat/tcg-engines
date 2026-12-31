//
// Discarded Mob (ac-tp1-019) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/discarded-mob.generated.ts";

export const DiscardedMob = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  abilities: [],
});
