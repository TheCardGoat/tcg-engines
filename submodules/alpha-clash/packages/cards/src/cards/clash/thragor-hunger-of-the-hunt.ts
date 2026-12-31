//
// Thragor, Hunger of the Hunt (ac-ac7-020) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/thragor-hunger-of-the-hunt.generated.ts";

export const ThragorHungerOfTheHunt = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Sentinel Symbol / [Savior Symbol], Close Combat",
    },
    {
      kind: "unparsed",
      text: "This gets +3/+0 until end of turn.",
    },
    {
      kind: "unparsed",
      text: "If you control no other Clash cards, ready this card. This effect triggers once per turn.",
    },
  ],
});
