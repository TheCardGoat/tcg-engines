//
// Alpha Aster, Nexus Unbound (ac-ac6-111) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/alpha-aster-nexus-unbound.generated.ts";

export const AlphaAsterNexusUnbound = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if the Portal is open.",
    condition: { type: "portal", open: true },
  },
  abilities: [],
});
