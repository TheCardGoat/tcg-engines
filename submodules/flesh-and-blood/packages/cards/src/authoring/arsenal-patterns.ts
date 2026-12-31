import { goAgain, veil } from "../cards/shared/keywords.ts";
import type { FabEffect } from "@tcg/flesh-and-blood-types/authoring";
import type { SemanticAbilityMap } from "./card.ts";

export const vyleAbilities = {
  activate: {
    kind: "activated",
    abilityType: "instant",
    cost: {
      class: "mixed",
      type: "all",
      costs: [
        { class: "asset", type: "resources", amount: 2 },
        { class: "effect", type: "tap-self" },
      ],
    },
    effect: {
      type: "for-each",
      target: { selector: "each-hero" },
      effect: {
        type: "move-card",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "iteration-subject",
          zones: ["deck"],
          position: "top",
          count: 1,
        },
        to: { zone: "arsenal", visibility: "face-up" },
      },
    },
    condition: { type: "turn-player", who: "self" },
  },
  exposedArrow: {
    kind: "static",
    staticKind: "continuous",
    effect: {
      type: "modify-numeric",
      property: "power",
      amount: 1,
      op: "add",
      duration: "while-in-arena",
      target: {
        selector: "object",
        declared: "at-resolution",
        player: "controller",
        zones: ["combat-chain", "stack"],
        count: { type: "all" },
        filter: { typeBox: { subtypes: ["Arrow", "Attack"] } },
      },
    },
    condition: {
      type: "zone-count",
      zone: "arsenal",
      player: "opponent",
      filter: { hasStatus: "face-up" },
      comparison: { op: "gte", value: 1 },
    },
  },
} satisfies SemanticAbilityMap;

/** One bonus if either hero put a card of the printed color face up. */
export function incite(color: "red" | "blue", bonus: FabEffect): FabEffect {
  return {
    type: "sequence",
    steps: [
      {
        type: "move-card",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "controller",
          zones: ["deck"],
          position: "top",
          count: 1,
        },
        to: { zone: "arsenal", visibility: "face-up" },
        outputBinding: "yourCard",
      },
      {
        type: "move-card",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "opponent",
          zones: ["deck"],
          position: "top",
          count: 1,
        },
        to: { zone: "arsenal", visibility: "face-up" },
        outputBinding: "theirCard",
      },
      {
        type: "conditional",
        condition: {
          type: "or",
          conditions: [
            { type: "binding-matches", binding: "yourCard", filter: { color: [color] } },
            { type: "binding-matches", binding: "theirCard", filter: { color: [color] } },
          ],
        },
        then: bonus,
      },
    ],
  };
}
export const outlawAzaleaAbilities = {
  activate: {
    kind: "activated",
    abilityType: "instant",
    cost: {
      class: "mixed",
      type: "all",
      costs: [
        { class: "effect", type: "tap-self" },
        { class: "effect", type: "move-to-deck", from: "arsenal", position: "bottom", count: 1 },
      ],
    },
    effect: {
      type: "sequence",
      steps: [
        {
          type: "move-card",
          target: {
            selector: "object",
            declared: "at-resolution",
            player: "controller",
            zones: ["deck"],
            position: "top",
            count: 1,
          },
          to: { zone: "arsenal", visibility: "face-up" },
          outputBinding: "loaded",
        },
        {
          type: "conditional",
          condition: {
            type: "binding-matches",
            binding: "loaded",
            filter: { hasKeyword: "stealth" },
          },
          then: {
            type: "sequence",
            steps: [
              {
                type: "modify-numeric",
                property: "power",
                amount: 1,
                op: "add",
                duration: "this-turn",
                target: { selector: "binding", binding: "loaded" },
              },
              {
                type: "grant-property",
                property: { kind: "keyword", keyword: goAgain },
                duration: "this-turn",
                target: { selector: "binding", binding: "loaded" },
              },
            ],
          },
        },
        {
          type: "conditional",
          condition: {
            type: "binding-matches",
            binding: "loaded",
            filter: { typeBox: { subtypes: ["Arrow"] } },
          },
          then: {
            type: "grant-property",
            property: { kind: "keyword", keyword: veil },
            duration: "this-turn",
            target: { selector: "binding", binding: "loaded" },
          },
        },
      ],
    },
  },
} satisfies SemanticAbilityMap;
