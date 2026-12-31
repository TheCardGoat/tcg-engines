import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avenging-guy-practicing.generated.ts";

export const AvengingGuyPracticing = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: acPrintedCard.text,
      condition: {
        type: "allOf",
        conditions: [
          { type: "isAttacker" },
          { type: "isObstructor", target: { type: "obstructors" } },
        ],
      },
      statMod: { target: { type: "self" }, attack: -3 },
    },
  ],
});
