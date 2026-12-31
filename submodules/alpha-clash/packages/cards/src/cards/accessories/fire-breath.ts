//
// Fire Breath (ac-ac6-163) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/fire-breath.generated.ts";

export const FireBreath = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only a Dragon Contender.",
    host: {
      type: "card",
      zones: ["contender"],
      cardTypes: ["contender"],
      affiliations: ["dragon"],
    },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Wrath. Attach this to your Contender and deal five damage to target Clash card.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "wrath",
          declareTargets: true,
          effects: [
            {
              type: "attach",
              weapon: { type: "source" },
              host: { type: "contender", controller: "friendly" },
            },
            {
              type: "dealDamage",
              amount: 5,
              damageType: "non-clash",
              target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Attacking Dragons get +1/+0. Non-clash damage you deal lasts until end of turn.",
      statMod: {
        target: {
          type: "card",
          zones: ["contender", "clash"],
          cardTypes: ["clash", "contender"],
          attacking: true,
          affiliations: ["dragon"],
        },
        attack: 1,
        defense: 0,
      },
      keepNonClashDamageThisTurn: true,
    },
  ],
});
