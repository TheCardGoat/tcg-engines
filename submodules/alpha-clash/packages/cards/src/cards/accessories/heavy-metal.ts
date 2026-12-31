//
// Heavy Metal (ac-st2-010) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/heavy-metal.generated.ts";

export const HeavyMetal = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "attackDeclared" },
      condition: { type: "selfAttached" },
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      text: "Engage on attack. Reveal one. Take an Accessory or deal one damage to target opposing Contender.",
      effects: [
        {
          type: "revealTop",
          controller: "friendly",
          count: 1,
          bind: "metal",
          pick: { target: { type: "card", cardTypes: ["accessory"] }, destination: "hand" },
          remainder: "topOfDeck",
        },
        {
          type: "conditional",
          condition: { type: "boundCardInZone", binding: "metal", zone: "deck" },
          then: [
            {
              type: "dealDamage",
              amount: 1,
              damageType: "non-clash",
              target: {
                type: "declared",
                index: 0,
                selector: { type: "contender", controller: "opponent" },
              },
            },
          ],
        },
      ],
    },
  ],
});
