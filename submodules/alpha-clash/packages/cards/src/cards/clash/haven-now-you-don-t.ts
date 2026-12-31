//
// Haven, Now You Don't (ac-ac4-099) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-now-you-don-t.generated.ts";

export const HavenNowYouDonT = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Put one Collection Counter on target Relic you control. Your Contender gains one health.\nWhen this card is defeated or sent to Oblivion, the next time you would put Collection Counters on a Relic you control this turn, twice that many Collection Counters are put on it instead.",
    },
  ],
});
