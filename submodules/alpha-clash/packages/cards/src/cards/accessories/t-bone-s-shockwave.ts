import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/t-bone-s-shockwave.generated.ts";

export const TBoneSShockwave = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayCardType", cardType: "clash", costAtLeast: 4 },
  effects: [{ type: "engageIncomingClash" }],
});
