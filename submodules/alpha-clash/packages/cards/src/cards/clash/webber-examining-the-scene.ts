//
// Webber, Examining the Scene (ac-ac4-134) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/webber-examining-the-scene.generated.ts";

export const WebberExaminingTheScene = defineCard(acPrintedCard, {
  keywords: ["observant"],
  abilities: [
    {
      kind: "unparsed",
      text: "Observant",
    },
    {
      kind: "unparsed",
      text: "You may search your deck for aWeapon card without Unrivaled and reveal it, shuffle your deck, then put that card on top.",
    },
  ],
});
