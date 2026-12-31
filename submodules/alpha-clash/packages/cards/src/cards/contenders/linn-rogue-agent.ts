import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/linn-rogue-agent.generated.ts";

const watch = { controller: "opponent", cardTypes: ["clash"], hasCounter: "bounty" } as const;
export const LinnRogueAgent = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Friendly Clash cards may attack ready Clash cards with Bounty counters.",
      healthThreshold: 30,
      canAttackReady: {
        attacker: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
        target: {
          type: "card",
          controller: "opponent",
          zones: ["clash"],
          cardTypes: ["clash"],
          hasCounter: "bounty",
        },
      },
    },
    {
      kind: "triggered",
      text: "The controller of a defeated opposing Clash with Bounty diminishes two.",
      healthThreshold: 10,
      trigger: { event: "defeated" },
      observer: watch,
      effects: [{ type: "diminish", amount: 2, controller: "opponent" }],
    },
    {
      kind: "triggered",
      text: "On the first qualifying defeat each turn, give friendly Rogue Clash cards +1 attack this turn.",
      healthThreshold: 10,
      oncePerTurn: true,
      trigger: { event: "defeated" },
      observer: watch,
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
            affiliations: ["rogue"],
          },
          attack: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
