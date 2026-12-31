import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/advantageous-maneuver.generated.ts";
export const AdvantageousManeuver = defineCard(acPrintedCard, {
  effects: [
    { type: "draw", controller: "friendly", amount: 1 },
    { type: "optional", prompt: "Activate the Portal?", effects: [{ type: "activatePortal" }] },
  ],
});
