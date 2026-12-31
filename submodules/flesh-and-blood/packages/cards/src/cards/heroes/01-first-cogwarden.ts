import { defineLocalizedCard, type SemanticAbilityMap } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/01-first-cogwarden.generated.ts";
import { goAgain } from "../shared/keywords.ts";

const card01FirstCogwardenAbilities = {
  loadArrow: {
    kind: "activated",
    abilityType: "instant",
    cost: {
      class: "mixed",
      type: "all",
      costs: [
        { class: "asset", type: "resources", amount: 1 },
        { class: "effect", type: "tap-self" },
      ],
    },
    effect: {
      type: "if-you-do",
      effect: {
        type: "move-card",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "controller",
          zones: ["banished"],
          count: 1,
          filter: { typeBox: { subtypes: ["Arrow"] }, banishedByYourBoostThisTurn: true },
        },
        to: { zone: "arsenal", visibility: "face-up" },
        outputBinding: "loaded",
      },
      then: {
        type: "add-counter",
        counter: { kind: "numeric", property: "power", value: 1 },
        target: { selector: "binding", binding: "loaded" },
        count: 2,
      },
    },
  },
  quicken: {
    kind: "activated",
    abilityType: "instant",
    cost: {
      class: "mixed",
      type: "all",
      costs: [
        { class: "asset", type: "resources", amount: 1 },
        { class: "effect", type: "tap-self" },
      ],
    },
    effect: {
      type: "grant-property",
      property: { kind: "keyword", keyword: goAgain },
      duration: "this-turn",
      target: { selector: "this-attack" },
      appliesTo: {
        next: { typeBox: { subtypes: ["Arrow"] }, hasCounter: "+1{p}" },
        events: ["play"],
        count: 1,
      },
    },
  },
} satisfies SemanticAbilityMap;
export const card01FirstCogwarden = defineLocalizedCard<typeof card01FirstCogwardenAbilities>(
  fabCardIdentitiesByCanonicalId["LKgRPgjPC6jCczFRw7jCB"],
  { abilities: card01FirstCogwardenAbilities },
);
