//
// Haven (ac-tp1-015) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven.generated.ts";

export const Haven = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: 'Create a 0/1 blue [Alpha symbol] Streak Clash token with Interceptionand it gets, "This card\'s attack and defense cannot be modified and cards cannot be attached to it."',
    },
  ],
});
