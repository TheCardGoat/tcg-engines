import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/gotcha.generated.ts";

export const Gotcha = defineCard(acPrintedCard, {
  responseCondition: {
    type: "answeredPlayCardType",
    cardType: "accessory",
    subtypes: ["trap"],
    trapActivation: true,
  },
  effects: [{ type: "negate", toZone: "sendOblivion" }],
});
