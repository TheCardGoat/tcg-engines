import { attackActionFilter } from "@tcg/flesh-and-blood-types";
import { defineLocalizedCard, type SemanticAbilityMap } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/cogwerx-gyrostriders.generated.ts";
import { goAgain } from "../shared/keywords.ts";

const cogwerxGyrostridersAbilities = {
  stayTapped: {
    kind: "static",
    staticKind: "continuous",
    effect: {
      type: "rule-modification",
      mode: "restrict",
      action: "untap",
      subject: { selector: "self" },
      duration: "while-in-arena",
    },
    condition: {
      type: "and",
      conditions: [
        { type: "phase-is", phase: "end" },
        { type: "turn-player", who: "self" },
      ],
    },
  },
  unwind: {
    kind: "activated",
    abilityType: "instant",
    cost: { class: "effect", type: "tap-self" },
    effect: {
      type: "untap",
      target: {
        selector: "object",
        declared: "at-resolution",
        player: "controller",
        zones: ["hero"],
        count: 1,
      },
    },
  },
  burst: {
    kind: "activated",
    abilityType: "instant",
    cost: { class: "effect", type: "destroy-self" },
    effect: {
      type: "grant-property",
      property: { kind: "keyword", keyword: goAgain },
      duration: "this-turn",
      target: { selector: "this-attack" },
      appliesTo: {
        next: attackActionFilter({ playedFromZones: ["arsenal"] }),
        events: ["play"],
        count: 1,
      },
    },
    condition: {
      type: "not",
      condition: {
        type: "compare-amount",
        amount: { type: "count", what: "activations-of-source-this-turn" },
        comparison: { op: "gte", value: 1 },
      },
    },
  },
} satisfies SemanticAbilityMap;
export const cogwerxGyrostriders = defineLocalizedCard<typeof cogwerxGyrostridersAbilities>(
  fabCardIdentitiesByCanonicalId["hJ96HRtFL7kLcjFJ8bccK"],
  { abilities: cogwerxGyrostridersAbilities },
);
