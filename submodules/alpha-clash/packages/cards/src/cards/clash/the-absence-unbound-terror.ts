import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/the-absence-unbound-terror.generated.ts";

export const TheAbsenceUnboundTerror = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "defeated" },
      text: "Banish this card on Defeat.",
      effects: [{ type: "banish", target: { type: "source", zones: ["clash"] } }],
    },
    {
      kind: "triggered",
      trigger: { event: "banished" },
      text: "Void. Give target friendly The Absence card +1 attack this turn.",
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            characterName: "The Absence",
            chosen: true,
          },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
