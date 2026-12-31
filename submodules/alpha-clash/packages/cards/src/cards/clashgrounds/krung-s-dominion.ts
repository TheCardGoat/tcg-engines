//
// Krung's Dominion (ac-ac4-003) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/krung-s-dominion.generated.ts";

export const KrungSDominion = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Search your deck for a [Discarded symbol] Clash card and put it into your Oblivion. Then shuffle your deck.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            affiliations: ["discarded"],
            zones: ["deck"],
          },
          min: 0,
          max: 1,
          then: [
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "selected" },
              destination: "oblivion",
              amount: 1,
            },
          ],
        },
        { type: "shuffleDeck", controller: "friendly" },
      ],
    },
    {
      kind: "static",
      text: "[Bardaga] Clash cards get -1/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          planets: ["Bardaga"],
          zones: ["clash"],
        },
        attack: -1,
        defense: 1,
      },
    },
    {
      kind: "static",
      text: "If the Portal is open, [Discarded symbol] Clash cards can't lose abilities.",
      condition: { type: "portal", open: true },
      abilityLossProtection: {
        target: {
          type: "card",
          cardTypes: ["clash"],
          affiliations: ["discarded"],
          zones: ["clash"],
        },
      },
    },
  ],
});
