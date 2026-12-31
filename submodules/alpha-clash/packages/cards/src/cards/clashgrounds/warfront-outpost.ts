//
// Warfront Outpost (ac-ac4-121) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/warfront-outpost.generated.ts";

export const WarfrontOutpost = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: '[Alpha Hunter symbol] Clash cards get, "',
    },
    {
      kind: "unparsed",
      text: 'Deal one damage to target Clash card."\n[Earth] Clash cards you control get, "Counter - Attack: You may engage this card and deal one damage to target attacking Clash card."',
    },
  ],
});
