//
// Wartorn Battlefield (ac-sotv-037) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/wartorn-battlefield.generated.ts";

export const WartornBattlefield = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: 'Your contender gets, "',
    },
    {
      kind: "unparsed",
      text: 'Create one War Minion token".',
    },
    {
      kind: "unparsed",
      text: "You may reduce the attach costs of Weapons you control by Fire by engaging a War Minion Clash token.",
    },
  ],
});
