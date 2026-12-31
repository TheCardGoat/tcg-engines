import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-the-empath.generated.ts";

export const ClarityTheEmpath = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      counter: "play",
      text: "On the next non-clash damage to a friendly Clash card, may engage to take the damage instead.",
      effects: [
        {
          type: "redirectNextNonClashDamage",
          target: {
            type: "card",
            zones: ["clash"],
            cardTypes: ["clash"],
            controller: "friendly",
            chosen: true,
          },
        },
      ],
    },
  ],
});
