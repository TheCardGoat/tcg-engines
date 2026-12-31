import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/sharpshooter-moxie.generated.ts";

export const SharpshooterMoxie = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayCardType", cardType: "clash", costAtMost: 2 },
  effects: [{ type: "sendIncomingInsteadOfEntering" }],
});
