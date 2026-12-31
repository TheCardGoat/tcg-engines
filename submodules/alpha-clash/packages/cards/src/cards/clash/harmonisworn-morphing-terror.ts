import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/harmonisworn-morphing-terror.generated.ts";

export const HarmoniswornMorphingTerror = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: acPrintedCard.text,
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            zones: ["clash"],
            cardTypes: ["clash"],
            planets: ["Synthoria"],
            chosen: true,
          },
          attack: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
