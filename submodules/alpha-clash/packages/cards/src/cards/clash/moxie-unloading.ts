//
// Moxie, Unloading (ac-ac4-129) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/moxie-unloading.generated.ts";

export const MoxieUnloading = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "unparsed",
      text: "Exclusive",
    },
    {
      kind: "unparsed",
      text: "Whenever an opponent draws one or more cards, deal one damage to target Contender or Clash card.",
    },
    {
      kind: "unparsed",
      text: "If this card has two or more attached Weapons, it gets Close Combat and Breakthrough.",
    },
  ],
});
