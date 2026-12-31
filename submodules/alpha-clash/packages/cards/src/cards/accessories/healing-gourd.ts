//
// Healing Gourd (ac-ac6-097) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/healing-gourd.generated.ts";

export const HealingGourd = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only Master Zephyrion.",
    host: {
      type: "card",
      zones: ["contender"],
      cardTypes: ["contender"],
      characterName: "Master Zephyrion",
    },
  },
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Master Zephyrion can engage to gain one health or two at five or less.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "activated",
          phase: "primary",
          text: "Engage to gain health.",
          cost: { kind: "engage", target: { type: "self" } },
          effects: [
            {
              type: "conditional",
              condition: {
                type: "contenderHealth",
                controller: "friendly",
                comparison: { operator: "lte", value: 5 },
              },
              then: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
              otherwise: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
            },
          ],
        },
      },
    },
    {
      kind: "triggered",
      text: "Detach this after your Contender takes clash damage.",
      trigger: { event: "contenderDamaged", combatKind: "clash" },
      observer: { controller: "friendly" },
      condition: { type: "selfAttached" },
      effects: [{ type: "detach", target: { type: "source" } }],
    },
  ],
});
