import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/holy-purge.generated.ts";

export const HolyPurge = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      attachmentsOnly: true,
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
    {
      type: "suppressAbilities",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
});
