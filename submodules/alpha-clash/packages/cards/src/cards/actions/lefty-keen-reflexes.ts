import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/lefty-keen-reflexes.generated.ts";

export const LeftyKeenReflexes = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  effects: [
    { type: "ready", target: { type: "contender", controller: "friendly" } },
    {
      type: "empower",
      target: {
        type: "card",
        zones: ["contender"],
        controller: "friendly",
        characterNames: ["Mean-Streak", "Haven"],
      },
    },
  ],
  abilities: [
    {
      kind: "activated",
      phase: "primary",
      text: "Engage this card to add a Streak Counter to an ally and give an opposing Clash card -1/-0 until your next turn.",
      cost: { kind: "engage", target: { type: "source" } },
      condition: { type: "selfAttached" },
      effects: [
        {
          type: "addCounters",
          counter: "streak",
          amount: 1,
          target: {
            type: "declared",
            index: 0,
            selector: {
              type: "card",
              zones: ["clash"],
              controller: "friendly",
              cardTypes: ["clash"],
            },
          },
        },
        {
          type: "modifyStats",
          attack: -1,
          defense: 0,
          duration: "startOfGrantedNextTurn",
          target: {
            type: "declared",
            index: 1,
            selector: {
              type: "card",
              zones: ["clash"],
              controller: "opponent",
              cardTypes: ["clash"],
            },
          },
        },
      ],
    },
    {
      kind: "static",
      condition: { type: "selfAttached" },
      replaceLethalHealthLossToHost: true,
      text: "If the attached Contender would fall to zero health or below, leave it at one, prevent further damage this turn and put this card on the bottom of the deck.",
    },
  ],
});
