//
// Marcus, Swift Messenger (ac-sotv-031) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/marcus-swift-messenger.generated.ts";

export const MarcusSwiftMessenger = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "The first time a Clashground you control would leave play each turn, ready this.",
    },
    {
      kind: "unparsed",
      text: "While you control a Clashground, this gets +0/+1.",
    },
  ],
});
