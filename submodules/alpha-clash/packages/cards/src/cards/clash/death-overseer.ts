import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-overseer.generated.ts";
export const DeathOverseer = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [
    {
      kind: "activated",
      text: "Once per turn, during your Primary Phase, you may send a Clash card you control to Oblivion. If you do, banish target card in target player's Oblivion. If the Portal is open, banish two target cards instead.",
      phase: "primary",
      oncePerTurn: true,
      requiredTargets: {
        target: { type: "card", controller: "any", zones: ["oblivion"] },
        amount: 1,
        portalAmount: 2,
        sameController: true,
      },
      sendCost: {
        amount: 1,
        target: { type: "card", controller: "friendly", zones: ["clash"], cardTypes: ["clash"] },
      },
      effects: [
        {
          type: "banish",
          target: {
            type: "selected",
            zones: ["oblivion"],
            selector: { type: "card", controller: "any", zones: ["oblivion"] },
          },
        },
      ],
    },
  ],
});
