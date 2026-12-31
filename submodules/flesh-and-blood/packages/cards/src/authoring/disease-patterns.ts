import type { SemanticAbilityMap } from "./card.ts";
import type { FabCondition, FabEffect } from "@tcg/flesh-and-blood-types/authoring";

/** Infection follows current control. A disease need not be a token. */
export function infected(player: "controller" | "defending-hero" | "opponent"): FabCondition {
  return { type: "control-object", player, filter: { typeBox: { subtypes: ["Disease"] } } };
}

import { attackActionFilter, grantKeyword, plusPower } from "@tcg/flesh-and-blood-types";
import { grantOnHitToTargetAttack } from "./attack-patterns.ts";
import { goAgain } from "../cards/shared/keywords.ts";

export function afflictOnHit(
  tokens: readonly ("frailty" | "inertia" | "bloodrot-pox")[],
  bonus: "go-again" | "power",
): FabEffect {
  const filter = attackActionFilter({
    typeBox: { supertypes: ["Assassin"] },
    hasStatus: "attacking",
  });
  const target = {
    selector: "object",
    declared: "on-stack",
    zones: ["combat-chain"],
    filter,
    count: 1,
  } as const;
  return {
    type: "sequence",
    steps: [
      bonus === "power"
        ? plusPower(3, { target, duration: "this-chain-link" })
        : grantKeyword(goAgain, { target, duration: "this-chain-link" }),
      grantOnHitToTargetAttack({
        filter,
        effect: {
          type: "sequence",
          steps: tokens.map((token) => ({
            type: "create-token",
            token,
            creator: "effect-controller",
            controller: "attack-target",
          })),
        },
      }),
    ],
  };
}

export function backAlley(token: "exertion" | "bloodrot-pox" | "inertia"): SemanticAbilityMap {
  return {
    fromDeck: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          kind: "any-of",
          patterns: [
            {
              name: "move-zone",
              actor: { kind: "any" },
              observes: { kind: "source", selector: "moved-object" },
              from: ["deck"],
              faceDown: false,
              byActivatedAbilityOrActionCard: true,
            },
            {
              name: "banish",
              actor: { kind: "any" },
              observes: { kind: "source", selector: "moved-object" },
              from: ["deck"],
              faceDown: false,
              byActivatedAbilityOrActionCard: true,
            },
          ],
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "choice",
          options: [
            { type: "create-token", token, controller: "controller", creator: "effect-controller" },
            { type: "create-token", token, controller: "opponent", creator: "effect-controller" },
          ],
        },
      },
    },
  };
}
