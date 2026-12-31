//
// Webber, Brave Grenadier (ac-st3-002) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/webber-brave-grenadier.generated.ts";

export const WebberBraveGrenadier = defineCard(acPrintedCard, {
  keywordValues: {
    barrage: 1,
  },
  abilities: [
    {
      kind: "unparsed",
      text: "Barrage 1",
    },
    {
      kind: "unparsed",
      text: "If this Clash card has an attached Weapon with [Grenade] in its name, damage dealt from this card's Barrage ability is doubled until the end of this Clash.",
    },
  ],
});
