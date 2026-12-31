//
// Defiler's Domain (ac-sotv-010) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/defiler-s-domain.generated.ts";

export const DefilerSDomain = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Whenever an effect would put one or more Toxic Counters on a Clash card you don‚Äôt control, increase the number by one.",
    },
    {
      kind: "unparsed",
      text: "Put a Toxic Counter on target Clash card.",
    },
    {
      kind: "unparsed",
      text: "When a Clash card you control with one or more Toxic Counters on it deals clash damage, you may add one Toxic Counter to each opposing Clash card in the clash.",
    },
  ],
});
