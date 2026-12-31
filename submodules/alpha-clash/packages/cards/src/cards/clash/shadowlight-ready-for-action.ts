//
// Shadowlight, Ready for Action (ac-tp1-016) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-ready-for-action.generated.ts";

export const ShadowlightReadyForAction = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "When this card is discarded from your hand, you may pay BW. If you do, put it into play instead.",
    },
    {
      kind: "unparsed",
      text: "This card gets +X/+0 for each [Shadowlight] in your Oblivion.",
    },
  ],
});
