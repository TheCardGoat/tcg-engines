//
// Genesis, Harbinger of War (ac-ac6-150) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/genesis-harbinger-of-war.generated.ts";

export const GenesisHarbingerOfWar = defineCard(acPrintedCard, {
  keywords: ["breakthrough"],
  abilities: [],
});
