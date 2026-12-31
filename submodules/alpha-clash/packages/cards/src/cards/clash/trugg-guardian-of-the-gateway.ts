//
// Trugg, Guardian of the Gateway (ac-ac3-014) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/trugg-guardian-of-the-gateway.generated.ts";

export const TruggGuardianOfTheGateway = defineCard(acPrintedCard, {
  keywords: ["ambush", "necrotic"],
  abilities: [],
});
