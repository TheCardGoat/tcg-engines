import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dark-bargain.generated.ts";

// Gap: Both Contenders losing their last health through this non-damage effect
// still use the engine active-player winner fallback. The v8 simultaneous-damage
// exceptions do not specify this non-damage case; a publisher ruling is needed.
export const DarkBargain = defineCard(acPrintedCard, {
  effects: [
    { type: "eachPlayerSendClash" },
    { type: "loseHealth", controller: "any", amount: 1 },
    { type: "draw", controller: "any", amount: 1 },
  ],
});
