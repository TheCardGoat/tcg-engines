import type { AcEffect } from "@tcg/alpha-clash-types";
/** Rule 380.80a. War Minions are Clash tokens, distinct from other War cards. */
export const warMinion = {
  name: "War Minion",
  cardType: "clash",
  attack: 1,
  defense: 1,
  colors: ["red"],
  affiliation: "harbinger",
} as const;
export const ourMinions = {
  type: "card",
  zones: ["clash"],
  controller: "friendly",
  cardTypes: ["clash"],
  tokenOnly: true,
  exactNames: ["War Minion"],
} as const;
export const warOnly = {
  text: "Attach only to a War Contender.",
  host: { type: "card", zones: ["contender"], cardTypes: ["contender"], characterName: "War" },
} as const;
export function detachJavelin(thenIfDetached: readonly AcEffect[]): AcEffect {
  return { type: "detach", target: { type: "bound", binding: "grantingCard" }, thenIfDetached };
}
