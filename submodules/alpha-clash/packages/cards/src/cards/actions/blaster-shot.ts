import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/blaster-shot.generated.ts";
const goods = {
  type: "card",
  zones: ["accessory"],
  cardTypes: ["accessory"],
  subtypes: ["contraband"],
  controller: "active",
  tokenOnly: true,
} as const;
export const BlasterShot = defineCard(acPrintedCard, {
  targetDeclaration: { target: goods, countX: true },
  effects: [
    { type: "damageOwnController", target: { type: "selected", selector: goods }, amount: 2 },
    { type: "sendToOblivion", target: { type: "selected", selector: goods } },
  ],
});
