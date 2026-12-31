//
// Noxious Alleyway (ac-ac4-034) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/noxious-alleyway.generated.ts";

export const NoxiousAlleyway = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Move one Toxic Counter from a Relic you control to target attacking Clash card.",
      counter: "attack",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      effects: [
        {
          type: "addCounters",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["relic"],
            hasCounter: "toxic",
            limit: 1,
          },
          counter: "toxic",
          amount: -1,
        },
        {
          type: "addCounters",
          target: {
            type: "attacking",
          },
          counter: "toxic",
          amount: 1,
        },
      ],
    },
    {
      kind: "static",
      text: "Clash cards get -1/-0 for each Toxic Counter on them.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
        },
        attack: {
          perCounter: "toxic",
        },
      },
    },
  ],
});
