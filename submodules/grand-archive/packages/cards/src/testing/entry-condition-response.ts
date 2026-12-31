import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveCard,
  GrandArchiveEffect,
} from "@tcg/grand-archive-types";
import { idleThoughts } from "../cards/DOA/actions/idle-thoughts.ts";

/** Synthetic fast responses isolate a condition change while a real card's entry trigger is pending. */
export function entryConditionResponse(
  name: string,
  effect: GrandArchiveEffect,
): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  if (idleThoughts.layout.kind !== "single-faced") throw new Error("Expected single face");
  return {
    ...idleThoughts,
    canonicalId: `entry-response-${name}`,
    slug: `entry-response-${name}`,
    layout: {
      kind: "single-faced",
      face: {
        ...idleThoughts.layout.face,
        id: `entry-response-${name}:face:default`,
        catalogId: `entry-response-${name}`,
        name: `Entry response ${name}`,
        cost: { kind: "reserve", amount: 0 },
        speed: "fast",
        abilities: [
          {
            id: `entry-response-${name}-a1`,
            kind: "card-resolution",
            text: "Synthetic condition boundary",
            effect,
          },
        ],
      },
    },
  };
}

/** Leave hand and memory available for death triggers that count or spend them. */
export function removeAllies(
  player: "controller" | "opponent" = "controller",
  kind: "destroy" | "banish-object" = "destroy",
) {
  return entryConditionResponse(`${kind}-${player}-allies`, {
    kind,
    subject: {
      kind: "each",
      collection: { zones: ["field"], player, filter: { kind: "type", oneOf: ["ALLY"] } },
    },
  });
}

/** Separate the battlefield controller from the owner without changing either card's definition. */
export function transferObjects(
  type: "ALLY" | "ITEM" | "WEAPON" | "PHANTASIA",
  to: "controller" | "opponent" = "controller",
) {
  return entryConditionResponse(`transfer-${type}-to-${to}`, {
    kind: "change-control",
    controller: to,
    subject: {
      kind: "each",
      collection: {
        zones: ["field"],
        player: to === "controller" ? "opponent" : "controller",
        filter: { kind: "type", oneOf: [type] },
      },
    },
  });
}
