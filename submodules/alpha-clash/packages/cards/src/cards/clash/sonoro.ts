//
// Sonoro (ac-ac1-027) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sonoro.generated.ts";

export const Sonoro = defineCard(acPrintedCard, {});
