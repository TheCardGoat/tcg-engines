import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/linn-neutralizing-threats.generated.ts";

export const LinnNeutralizingThreats = defineCard(acPrintedCard, {
  keywords: ["interception"],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "defeated" },
      text: "Put a Bounty counter on an opposing Clash card.",
      effects: [
        {
          type: "addCounters",
          counter: "bounty",
          amount: 1,
          target: {
            type: "card",
            controller: "opponent",
            zones: ["clash"],
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
  ],
});
