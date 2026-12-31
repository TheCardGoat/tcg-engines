import type { FabEffect } from "@tcg/flesh-and-blood-types/authoring";
import type { SemanticAbilityMap } from "./card.ts";

type Task = Extract<FabEffect, { type: "contract-task" }>;

/** CR 8.4.7. Only completion of this source's task pays its own Silver. */
export function silverContract(task: Omit<Task, "type">) {
  return {
    contract: {
      kind: "resolution",
      label: { name: "contract" },
      effect: { type: "contract-task", ...task },
    },
    reward: {
      kind: "static",
      staticKind: "triggered",
      label: { name: "contract" },
      trigger: {
        kind: "event",
        event: {
          name: "complete-contract",
          actor: { kind: "player", player: "ability-controller" },
          observes: { kind: "source", selector: "object" },
        },
      },
      resolution: {
        kind: "effect",
        effect: { type: "create-token", token: "silver", controller: "controller" },
      },
    },
  } satisfies SemanticAbilityMap;
}

export function banishDeckTop(count = 1): FabEffect {
  return {
    type: "banish",
    target: {
      selector: "object",
      declared: "at-resolution",
      player: "attack-target",
      zones: ["deck"],
      position: "top",
      count,
    },
    outputBinding: "banished",
  };
}

import { attackActionFilter, plusPower } from "@tcg/flesh-and-blood-types";
import { grantOnHitToTargetAttack } from "./attack-patterns.ts";

export function intelReaction(zone: "hand" | "arsenal" | "deck"): FabEffect {
  const filter = attackActionFilter({
    typeBox: { supertypes: ["Assassin"] },
    hasLabel: "contract",
    hasStatus: "attacking",
  });
  return {
    type: "sequence",
    steps: [
      plusPower(1, {
        duration: "this-chain-link",
        target: {
          selector: "object",
          declared: "on-stack",
          zones: ["combat-chain"],
          count: 1,
          filter,
        },
      }),
      grantOnHitToTargetAttack({
        filter,
        effect:
          zone === "deck"
            ? banishDeckTop()
            : {
                type: "banish",
                target: {
                  selector: "object",
                  declared: "at-resolution",
                  player: "attack-target",
                  chooser: "opponent",
                  zones: [zone],
                  count: 1,
                },
              },
      }),
    ],
  };
}

/** These abilities equip the same physical card that is in the graveyard. */
export const reequipWithSilver = {
  kind: "static",
  staticKind: "triggered",
  functionalZones: ["graveyard"],
  trigger: {
    kind: "event",
    event: {
      name: "start-phase",
      actor: { kind: "player", player: "ability-controller" },
      observes: { kind: "none" },
    },
  },
  resolution: {
    kind: "effect",
    effect: {
      type: "optional",
      effect: {
        type: "destroy",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "controller",
          zones: ["permanent"],
          count: 2,
          filter: { name: "Silver", typeBox: { metatypes: ["Token"] } },
        },
      },
      then: { type: "equip", target: { selector: "self" } },
    },
  },
} satisfies SemanticAbilityMap[string];

/** The chosen name is local to this resolution. The other player reveals, even on a miss. */
export function nameAndReveal(player: "attacking-hero" | "defending-hero"): FabEffect {
  return {
    type: "sequence",
    steps: [
      { type: "name-card", suggestions: ["visible-cards"] },
      {
        type: "reveal",
        target: {
          selector: "object",
          declared: "at-resolution",
          player,
          zones: ["deck"],
          position: "top",
          count: 1,
        },
        outputBinding: "top",
      },
      {
        type: "conditional",
        condition: { type: "binding-matches", binding: "top", filter: { hasStatus: "named-card" } },
        then: {
          type: "sequence",
          steps: [
            { type: "banish", target: { selector: "binding", binding: "top" } },
            { type: "create-token", token: "silver", controller: "controller" },
          ],
        },
      },
    ],
  };
}
