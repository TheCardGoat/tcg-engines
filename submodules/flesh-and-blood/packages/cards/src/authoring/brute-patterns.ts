import type { SemanticAbilityMap } from "./card.ts";
import { goAgain } from "../cards/shared/keywords.ts";
export const zuulAbilities = {
  strongClubs: {
    kind: "static",
    staticKind: "continuous",
    effect: {
      type: "grant-property",
      property: { kind: "keyword", keyword: goAgain },
      duration: "while-in-arena",
      target: {
        selector: "object",
        declared: "at-resolution",
        player: "controller",
        zones: ["weapon", "combat-chain"],
        count: { type: "all" },
        filter: { typeBox: { subtypes: ["Club"] }, power: { op: "gte", value: 6 } },
      },
    },
  },
  activate: {
    kind: "activated",
    abilityType: "instant",
    cost: { class: "effect", type: "tap-self" },
    effect: {
      type: "create-token",
      token: "might",
      controller: "controller",
      creator: "effect-controller",
    },
    condition: { type: "performed-this-turn", event: "club-hit", player: "controller" },
  },
} satisfies SemanticAbilityMap;
export const babazaAbilities = {
  activate: {
    kind: "activated",
    abilityType: "instant",
    cost: { class: "effect", type: "tap-self" },
    effect: {
      type: "choice",
      options: [
        {
          type: "create-token",
          token: "agility",
          controller: "controller",
          creator: "effect-controller",
        },
        {
          type: "create-token",
          token: "might",
          controller: "controller",
          creator: "effect-controller",
        },
        {
          type: "choice",
          options: [
            { type: "intimidate", target: "controller" },
            { type: "intimidate", target: "opponent" },
          ],
        },
      ],
    },
    condition: { type: "performed-this-turn", event: "beat-chest", player: "controller" },
  },
} satisfies SemanticAbilityMap;
