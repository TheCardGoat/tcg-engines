import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/time-to-go.generated.ts";
export const TimeToGo = defineCard(acPrintedCard, {
  effects: [
    { type: "optional", prompt: "Activate the Portal?", effects: [{ type: "activatePortal" }] },
  ],
});
