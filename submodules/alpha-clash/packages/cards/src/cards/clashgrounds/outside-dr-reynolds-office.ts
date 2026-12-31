//
// Outside Dr. Reynolds' Office (ac-ac5-122) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/outside-dr-reynolds-office.generated.ts";

export const OutsideDrReynoldsOffice = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "Red [Alpha symbol] Clash cards get Enrage 1. During your Primary Phase, you may engage this card and deal one damage to target Clash card you control.",
    },
  ],
});
