import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avenging-guy-taking-aim.generated.ts";

export const AvengingGuyTakingAim = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "During your Primary Phase, you may engage this card. If you do, target Clash card gets +2/+0 until end of turn.",
      phase: "primary",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "any",
            zones: ["clash"],
            cardTypes: ["clash"],
            chosen: true,
          },
          attack: 2,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
