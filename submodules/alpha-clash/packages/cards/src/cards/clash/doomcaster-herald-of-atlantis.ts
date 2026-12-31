//
// Doomcaster, Herald of Atlantis (ac-ac6-011) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster-herald-of-atlantis.generated.ts";

export const DoomcasterHeraldOfAtlantis = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "If the Portal is open, you may reveal the bottom card of your deck. If you do, add it to your hand. Then shuffle your deck.",
    },
  ],
});
