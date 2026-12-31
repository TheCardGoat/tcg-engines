import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-the-virulent.generated.ts";

const mark = [
  {
    type: "addCounters",
    target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    amount: 1,
    counter: "toxic",
  },
] as const;
export const PestilenceTheVirulent = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Enter. Put one Toxic Counter on target Clash card.",
      trigger: { event: "enterPlay" },
      effects: mark,
    },
    {
      kind: "triggered",
      text: "Defeat. Put one Toxic Counter on target Clash card.",
      trigger: { event: "defeated" },
      effects: mark,
    },
  ],
});
