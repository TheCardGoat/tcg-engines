//
// Shadowblade, Warden of Death (ac-ac6-124) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowblade-warden-of-death.generated.ts";

export const ShadowbladeWardenOfDeath = defineCard(acPrintedCard, {
  symbols: ["destroyer"],
  abilities: [
    {
      kind: "unparsed",
      text: "The defending player reveals the top card of their deck, then their Contender loses health equal to that card's initial resource cost unless they send that card to Oblivion.\nWhile you control two or more Bounty Counters on Clash cards you don't control, this card gets +1/+1.",
    },
  ],
});
