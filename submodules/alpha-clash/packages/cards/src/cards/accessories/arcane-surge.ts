//
// Arcane Surge (ac-ac7-061) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/arcane-surge.generated.ts";

export const ArcaneSurge = defineCard(acPrintedCard, {
  abilities: [
    // "Costs one less resource of a color of the card you banished" is
    // approximated as a generic one-shot reduction (rule 115.4 reduces the
    // total; color-locked reductions aren't modeled).
    {
      kind: "activated",
      text: "Engage: Banish target card in your Oblivion. If you do, the next Action you play this turn costs one less resource of a color of the card you banished.",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "banish",
          target: { type: "card", controller: "friendly", zones: ["oblivion"], chosen: true },
        },
        { type: "nextCostReduction", controller: "friendly", amount: 1, cardTypes: ["action"] },
      ],
    },
  ],
});
