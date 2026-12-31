import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/the-absence-shadow-incarnate.generated.ts";
export const TheAbsenceShadowIncarnate = defineCard(acPrintedCard, {
  deckRestrictions: [{ characterNames: ["The Absence"] }],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Your Contender loses one health.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "loseHealth", controller: "friendly", amount: 1 }],
    },
    { kind: "static", text: "This card must attack each turn if able.", mustAttack: true },
    {
      kind: "static",
      text: "Each +1/+1 counter adds one attack and defense.",
      statMod: {
        target: { type: "self" },
        attack: { perCounter: "+1/+1" },
        defense: { perCounter: "+1/+1" },
      },
    },
    {
      kind: "triggered",
      text: "Trigger - Attack: Banish a Clash with less attack. If you do, put a +1/+1 counter on this card.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "effectGroup",
          effects: [
            {
              type: "banish",
              target: {
                type: "card",
                controller: "any",
                zones: ["clash"],
                cardTypes: ["clash"],
                attackLessThanSource: true,
                chosen: true,
              },
            },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                { type: "addCounters", target: { type: "self" }, counter: "+1/+1", amount: 1 },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Void: Your Contender gains one health.",
      trigger: { event: "banished" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
  ],
});
