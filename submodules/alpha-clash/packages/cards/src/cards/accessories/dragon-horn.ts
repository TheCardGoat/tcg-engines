//
// Dragon Horn (ac-ac7-067) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
const unique = {
  type: "count",
  distinctNames: true,
  target: {
    type: "card",
    zones: ["clash", "accessory"],
    cardTypes: ["accessory"],
    controller: "friendly",
    faceDown: false,
  },
} as const;
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dragon-horn.generated.ts";

export const DragonHorn = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["sentinel"] }],
  attachRestriction: {
    text: "Only a Dragon.",
    host: { type: "card", zones: ["clash"], cardTypes: ["clash"], affiliations: ["dragon"] },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Wrath. Attach this to a friendly Dragon. If it attaches, Temper this.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "wrath",
          declareTargets: true,
          effects: [
            {
              type: "attach",
              weapon: { type: "source" },
              host: {
                type: "declared",
                index: 0,
                selector: {
                  type: "card",
                  zones: ["clash"],
                  controller: "friendly",
                  cardTypes: ["clash"],
                  affiliations: ["dragon"],
                },
              },
              then: [
                { type: "addCounters", counter: "temper", amount: 1, target: { type: "source" } },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Your attached Dragon gains one attack and defense for each different Accessory name you control.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: unique, defense: unique },
    },
  ],
});
