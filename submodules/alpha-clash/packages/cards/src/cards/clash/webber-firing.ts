//
// Webber, Firing (ac-tp1-005) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/webber-firing.generated.ts";

export const WebberFiring = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Counter - Attack: You may discard this card from your hand. If you do, target [Alpha Hunter symbol] card you control gets +1/+2 until the end of this clash.",
    },
  ],
});
