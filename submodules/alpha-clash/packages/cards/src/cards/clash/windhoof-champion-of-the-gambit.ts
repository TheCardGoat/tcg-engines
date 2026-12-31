//
// Windhoof, Champion of the Gambit (ac-ac7-089) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof-champion-of-the-gambit.generated.ts";

export const WindhoofChampionOfTheGambit = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Destroyer]",
    },
    {
      kind: "unparsed",
      text: "If you control a Clashground, you may put target [Arrow] card in your Oblivion on top of your deck.",
    },
    {
      kind: "unparsed",
      text: "The next Clashground you play this turn costs W less.\nThe first time you play a Clashground each turn, ready this.",
    },
  ],
});
