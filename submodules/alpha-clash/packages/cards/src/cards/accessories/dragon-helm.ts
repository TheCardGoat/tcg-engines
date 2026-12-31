//
// Dragon Helm (ac-ac4-156) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dragon-helm.generated.ts";

export const DragonHelm = defineCard(acPrintedCard, {
  keywords: ["safeguard", "unrivaled"],
  attachRestriction: {
    text: "Khagan only.",
    host: { type: "card", cardTypes: ["contender"], characterName: "Khagan" },
  },
  abilities: [
    {
      kind: "static",
      text: "Opposing card effects cannot send Khagan Clash cards you control to Oblivion.",
      moveGuard: {
        target: {
          type: "card",
          cardTypes: ["clash"],
          controller: "friendly",
          zones: ["clash"],
          characterName: "Khagan",
        },
        opponentsOnly: true,
        destinations: ["oblivion"],
      },
    },
    {
      kind: "static",
      text: "Give the attached Contender Safeguard.",
      condition: { type: "selfAttached" },
      grantKeyword: { target: { type: "self" }, keyword: "safeguard" },
    },
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Grant Khagan the Eternal Dragon activation.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "activated",
          text: "Engage this Contender and exhaust Dragon Helm to summon the Eternal Dragon with all four attachments.",
          condition: {
            type: "not",
            condition: {
              type: "targetIsLegal",
              target: {
                type: "card",
                zones: ["clash"],
                controller: "friendly",
                cardTypes: ["clash"],
                exactNames: ["Eternal Dragon"],
                tokenOnly: true,
              },
            },
          },
          cost: {
            kind: "exhaust",
            engageSource: true,
            target: {
              type: "card",
              zones: ["accessory"],
              cardTypes: ["accessory"],
              attachedTo: { type: "source" },
              nameIncludes: "Dragon Helm",
            },
          },
          effects: [
            {
              type: "conditional",
              condition: {
                type: "allOf",
                conditions: [
                  {
                    type: "targetIsLegal",
                    target: {
                      type: "card",
                      zones: ["accessory"],
                      cardTypes: ["accessory"],
                      attachedTo: { type: "source" },
                      nameIncludes: "Dragon Helm",
                    },
                  },
                  {
                    type: "targetIsLegal",
                    target: {
                      type: "card",
                      zones: ["accessory"],
                      cardTypes: ["accessory"],
                      attachedTo: { type: "source" },
                      nameIncludes: "Fire Mace",
                    },
                  },
                  {
                    type: "targetIsLegal",
                    target: {
                      type: "card",
                      zones: ["accessory"],
                      cardTypes: ["accessory"],
                      attachedTo: { type: "source" },
                      nameIncludes: "Flame Shield",
                    },
                  },
                  {
                    type: "targetIsLegal",
                    target: {
                      type: "card",
                      zones: ["accessory"],
                      cardTypes: ["accessory"],
                      attachedTo: { type: "source" },
                      nameIncludes: "Dragonscale Armor",
                    },
                  },
                ],
              },
              then: [
                {
                  type: "createTokens",
                  token: {
                    cardType: "clash",
                    name: "Eternal Dragon",
                    colors: ["green"],
                    affiliation: "alpha",
                    attack: 10,
                    defense: 10,
                    keywords: ["breakthrough", "exclusive", "flight"],
                  },
                  amount: 1,
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
