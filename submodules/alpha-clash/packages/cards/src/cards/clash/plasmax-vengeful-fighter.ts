//
// Plasmax, Vengeful Fighter (ac-ac4-104) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/plasmax-vengeful-fighter.generated.ts";

export const PlasmaxVengefulFighter = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "During your Primary Phase, you may engage two cards in your Resource Zone. If you do, deal one damage to this card and one damage to target Contender or Clash card.",
    },
  ],
});
