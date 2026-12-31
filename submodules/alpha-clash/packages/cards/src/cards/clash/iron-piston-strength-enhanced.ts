//
// Iron Piston, Strength Enhanced (ac-ac6-018) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/iron-piston-strength-enhanced.generated.ts";

export const IronPistonStrengthEnhanced = defineCard(acPrintedCard, {
  symbols: ["destroyer"],
  abilities: [
    {
      kind: "unparsed",
      text: "Diminish one card. If you do, this card gets +1/+0 until end of turn. If that card is a non-Trap Accessory, this card gets +2/+0 until end of turn instead.",
    },
  ],
});
