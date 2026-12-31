//
// Death, Vertical Assault (ac-sotv-006) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-vertical-assault.generated.ts";

export const DeathVerticalAssault = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "While the Portal is open, [Death] cards with Weapons attached get +1/+0 and Flight.",
    },
    {
      kind: "unparsed",
      text: "When this card would be sent to Oblivion, send target Accessory to Oblivion.",
    },
    {
      kind: "unparsed",
      text: "Reduce the attach cost of the next Weapon you attach this turn by Fire.",
    },
  ],
});
