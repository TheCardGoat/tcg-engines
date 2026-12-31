//
// Earth Gem (ac-ac4-026) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/earth-gem.generated.ts";

export const EarthGem = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Attach to Kilimanjaro only.",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Kilimanjaro" },
  },

  abilities: [
    {
      kind: "static",
      text: "Engage this Contender to boost a Clash card by the number of cards in your hand. Then send the attached Earth Gem to Oblivion.",
      condition: { type: "selfAttached" },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "activated",
          phase: "primary",
          text: "Engage this Contender to boost a Clash card by the number of cards in your hand. Then send the attached Earth Gem to Oblivion.",
          cost: { kind: "engage", target: { type: "self" } },
          effects: [
            {
              type: "modifyStats",
              target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
              attack: {
                type: "count",
                target: { type: "card", zones: ["hand"], controller: "friendly" },
              },
              duration: "endOfTurn",
            },
            {
              type: "sendToOblivion",
              target: {
                type: "card",
                zones: ["accessory"],
                cardTypes: ["accessory"],
                attachedTo: { type: "source" },
                nameIncludes: "Earth Gem",
              },
            },
          ],
        },
      },
    },
  ],
});
