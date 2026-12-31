//
// Shadowlight (ac-ac1-052) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight.generated.ts";

export const Shadowlight = defineCard(acPrintedCard, {
  abilities: [
    // The declaration validation rejects (Alpha symbol) obstructors; other
    // Clash cards may still obstruct her.
    {
      kind: "static",
      text: "This card can't be obstructed by (Alpha symbol) Clash cards.",
      obstructionGuard: { target: { type: "self" }, restrictAffiliations: ["alpha"] },
    },
  ],
});
