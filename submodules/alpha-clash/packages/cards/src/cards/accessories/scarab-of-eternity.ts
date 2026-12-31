import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/scarab-of-eternity.generated.ts";

export const ScarabOfEternity = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  attachRestriction: {
    text: "Attach to Kheprius.",
    host: { type: "card", zones: ["contender"], controller: "friendly", characterName: "Kheprius" },
  },
  conditionalAttachCost: {
    reduction: {
      target: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
      counter: "scarab",
      color: "blue",
    },
  },
  abilities: [
    {
      kind: "activated",
      phase: "primary",
      action: true,
      condition: { type: "selfAttached" },
      text: "Action while attached. Mark target opposing Clash card with a Scarab Counter.",
      effects: [
        {
          type: "addCounters",
          counter: "scarab",
          amount: 1,
          target: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "static",
      text: "The attached card gets +1/+1 and an Attack trigger that detaches Scarab of Eternity for an attack bonus.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Attack. Detach Scarab of Eternity and gain one attack per opposing Clash Scarab Counter until your next turn.",
          trigger: { event: "attackDeclared" },
          effects: [
            {
              type: "detach",
              target: { type: "bound", binding: "grantingCard" },
              thenIfDetached: [
                {
                  type: "withX",
                  amount: {
                    type: "counterTotal",
                    counter: "scarab",
                    target: {
                      type: "card",
                      zones: ["clash"],
                      controller: "opponent",
                      cardTypes: ["clash"],
                    },
                  },
                  effects: [
                    {
                      type: "modifyStats",
                      attack: { type: "declaredX" },
                      defense: 0,
                      target: { type: "source" },
                      duration: "startOfGrantedNextTurn",
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
