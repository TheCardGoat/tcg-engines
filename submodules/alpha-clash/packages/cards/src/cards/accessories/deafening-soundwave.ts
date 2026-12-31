import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/deafening-soundwave.generated.ts";

export const DeafeningSoundwave = defineCard(acPrintedCard, {
  effects: [],
  modes: [
    {
      label: "Prevent clash damage, then target player discards one card",
      effects: [
        { type: "preventClashDamage" },
        {
          type: "discard",
          controller: "any",
          target: { type: "player", controller: "any", chosen: true },
          amount: 1,
        },
      ],
    },
    {
      label: "Prevent clash damage, then target opponent may declare only one more attack",
      effects: [
        { type: "preventClashDamage" },
        {
          type: "limitFurtherAttacks",
          controller: "opponent",
          target: { type: "player", controller: "opponent", chosen: true },
          amount: 1,
        },
      ],
    },
  ],
});
