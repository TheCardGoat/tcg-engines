//
// Alpha Aster (ac-ac7-111) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/alpha-aster.generated.ts";

export const AlphaAster = defineCard(acPrintedCard, {});
