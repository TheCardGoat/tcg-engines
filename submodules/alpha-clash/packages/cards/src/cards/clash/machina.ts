//
// Machina (ac-ac1-104) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/machina.generated.ts";

export const Machina = defineCard(acPrintedCard, {});
