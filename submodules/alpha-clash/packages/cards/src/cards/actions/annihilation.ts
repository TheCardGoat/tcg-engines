import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/annihilation.generated.ts";
export const Annihilation = defineCard(acPrintedCard, {
  deckRestrictions: [{ colors: ["black"] }],
  effects: [
    {
      type: "defeat",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], status: "engaged" },
    },
  ],
});
