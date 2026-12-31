import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/cleansing-whirlwind-kick.generated.ts";

export const CleansingWhirlwindKick = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "activated",
      text: "Counter - Attack: Engage to suppress target attacking Clash card until end of turn.",
      counter: "attack",
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "suppressAbilities",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            attacking: true,
            chosen: true,
          },
        },
      ],
    },
  ],
});
