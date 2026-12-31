import { FAB_PLAYER_OWNED_CARD_ZONES } from "@tcg/flesh-and-blood-types";
import type { FabTarget } from "@tcg/flesh-and-blood-types/authoring";
import type { SemanticAbilityMap } from "./card.ts";

const ownedCards = {
  selector: "object",
  declared: "at-resolution",
  player: "controller",
  playerRelation: "owner",
  zones: FAB_PLAYER_OWNED_CARD_ZONES,
  count: { type: "all" },
} satisfies FabTarget;
const turnOver = {
  turnOver: {
    kind: "static",
    staticKind: "triggered",
    trigger: {
      kind: "event",
      event: {
        name: "end-phase",
        actor: { kind: "player", player: "ability-controller" },
        observes: { kind: "none" },
      },
    },
    resolution: {
      kind: "effect",
      effect: { type: "transform", target: { selector: "self" }, into: "traverse" },
    },
  },
} satisfies SemanticAbilityMap;
export const geniusAbilities = {
  ...turnOver,
  mechanologist: {
    kind: "static",
    staticKind: "continuous",
    effect: {
      type: "grant-property",
      property: { kind: "supertype", value: "Mechanologist" },
      target: ownedCards,
      duration: "while-in-arena",
    },
  },
} satisfies SemanticAbilityMap;
export const madAbilities = {
  ...turnOver,
  removeTypes: {
    kind: "static",
    staticKind: "continuous",
    effect: {
      type: "remove-property",
      property: { kind: "supertype", value: "class-and-talent", preventGains: true },
      target: ownedCards,
      duration: "while-in-arena",
    },
  },
} satisfies SemanticAbilityMap;
