//
// Thragor, Terrorizing Presence (ac-ac6-022) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/thragor-terrorizing-presence.generated.ts";

export const ThragorTerrorizingPresence = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive",
    },
    {
      kind: "unparsed",
      text: "If your Contender is [Thragor], you may return up to two target Clash cards from any Oblivion to target opponent's Clash Zone engaged. Until end of turn, those cards get, \"",
    },
    {
      kind: "unparsed",
      text: 'Your Contender loses one health".\nWhile you control less Clash cards than any opponent, this card gets Awe Factor 2.',
    },
    {
      kind: "unparsed",
      text: "Send target Clash card with an attack power of zero or less to its owner's Oblivion.",
    },
  ],
});
