//
// Death, Overseeing Destruction (ac-sotv-004) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-overseeing-destruction.generated.ts";

export const DeathOverseeingDestruction = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "You may discard a card. If you do activate the Portal.",
    },
    {
      kind: "unparsed",
      text: "You may play target Action card in your Oblivion with a resource cost of two or less this turn. If your Contender is a [Harbinger], you may play it without paying its resource cost. If that card enters Oblivion this turn, banish it instead.",
    },
  ],
});
