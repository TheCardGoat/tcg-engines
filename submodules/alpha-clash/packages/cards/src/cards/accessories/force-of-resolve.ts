import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/force-of-resolve.generated.ts";

export const ForceOfResolve = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["harbinger"], symbols: ["sentinel"] }],
  abilities: [
    {
      kind: "static",
      text: "Opposing Clash cards must attack if able.",
      mustAttack: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
    },
  ],
});
