import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-affliction-giver.generated.ts";

export const PestilenceAfflictionGiver = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Defeat. Opposing Clash cards carrying Toxic Counters get -1/-1 this turn.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
            hasCounter: "toxic",
          },
          attack: -1,
          defense: -1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
