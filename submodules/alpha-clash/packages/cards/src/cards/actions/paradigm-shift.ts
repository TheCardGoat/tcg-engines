import { nanoshields } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/paradigm-shift.generated.ts";

export const ParadigmShift = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["savior"] }],
  effects: [
    {
      type: "detach",
      target: { ...nanoshields, attached: true },
      thenIfDetached: [
        {
          type: "modifyStats",
          target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
          attack: 1,
          defense: 2,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
