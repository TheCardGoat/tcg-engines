//
// Dr. Sommers (ac-tp1-008) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/dr-sommers.generated.ts";

export const DrSommers = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "This card can only attack Clash cards.",
      attackRestriction: {
        target: { type: "self" },
        onlyCardTypes: ["clash"],
      },
    },
  ],
});
