//
// Webber, Tactical Breach (ac-ac7-159) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/webber-tactical-breach.generated.ts";

export const WebberTacticalBreach = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "This gets +1/+1 for each different named [Grenade] you control until the end of the turn.",
    },
  ],
});
