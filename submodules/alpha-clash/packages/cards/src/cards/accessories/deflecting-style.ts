//
// Deflecting Style (ac-ac7-100) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/deflecting-style.generated.ts";

export const DeflectingStyle = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      counter: "attack",
      text: "Engage. If attached, discard one and prevent its printed pips in damage to your Contender this clash.",
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "conditional",
          condition: { type: "selfAttached" },
          then: [
            {
              type: "selectCards",
              target: { type: "card", zones: ["hand"], controller: "friendly" },
              min: 1,
              max: 1,
              prompt: "Discard a card to prevent damage",
              then: [
                { type: "bindTarget", binding: "style", target: { type: "selected" } },
                { type: "discardSelected" },
                {
                  type: "conditional",
                  condition: { type: "discardedCountAtLeast", value: 1 },
                  then: [
                    {
                      type: "preventNextDamage",
                      target: { type: "contender", controller: "friendly" },
                      amount: {
                        type: "boundProperty",
                        binding: "style",
                        property: "specificResourceCost",
                      },
                      duration: "endOfClash",
                      damageType: "any",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
