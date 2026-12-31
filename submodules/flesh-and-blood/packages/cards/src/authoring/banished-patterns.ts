import type { SemanticAbilityMap } from "./card.ts";

export const playedFromBanished = {
  type: "played-this",
  per: "turn",
  onlySource: true,
  filter: { playedFromZones: ["banished"] },
} as const;

export const playFromBanished = {
  banishedPermission: {
    kind: "static",
    staticKind: "play",
    playEffect: { role: "permission", fromZones: ["banished"] },
  },
} satisfies SemanticAbilityMap;

// The discount is based on the play origin, even when a different effect
// also gives permission to play this card (CR 5.1.3d).
export const playFromBanishedForTwoLess = {
  ...playFromBanished,
  reduceBanishedCost: {
    kind: "static",
    staticKind: "play",
    condition: playedFromBanished,
    playEffect: { role: "cost-reduction", cost: { class: "asset", type: "resources", amount: 2 } },
  },
} satisfies SemanticAbilityMap;
