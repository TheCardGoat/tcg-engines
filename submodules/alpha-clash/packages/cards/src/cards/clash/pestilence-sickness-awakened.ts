//
// Pestilence, Sickness Awakened (ac-sotv-012) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-sickness-awakened.generated.ts";

export const PestilenceSicknessAwakened = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "You may remove three Toxic Counters you control. If you do, the next time this enters Oblivion this turn, put it into play engaged under your control.",
    },
    {
      kind: "unparsed",
      text: "At the end of the turn, if you control a Clashground, ready this.",
    },
  ],
});
