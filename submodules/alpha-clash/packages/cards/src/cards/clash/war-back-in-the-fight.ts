//
// War, Back in the Fight (ac-sotv-040) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-back-in-the-fight.generated.ts";

export const WarBackInTheFight = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "This card costs R less for each resource you control in excess of each opposing player.",
    },
  ],
});
