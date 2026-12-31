//
// Cadavros, Vile Virtuoso (ac-ac6-051) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cadavros-vile-virtuoso.generated.ts";

export const CadavrosVileVirtuoso = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "cardDiscarded", fromCardType: "contender" },
      optional: true,
      text: "If a Contender effect discards this card from your hand, you may draw a card.",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "activated",
      action: true,
      text: "Diminish two cards. If you do, your Contender gains one health.",
      effects: [
        { type: "diminish", controller: "friendly", amount: 2 },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 2 },
          then: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
