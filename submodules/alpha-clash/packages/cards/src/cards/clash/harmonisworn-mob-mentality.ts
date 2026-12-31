import { SYNTHORIAN } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/harmonisworn-mob-mentality.generated.ts";

const allSynthoria = {
  type: "cardCount",
  target: {
    type: "card",
    zones: ["clash"],
    controller: "friendly",
    cardTypes: ["clash"],
    excludePlanets: ["Synthoria"],
  },
  comparison: { operator: "eq", value: 0 },
} as const;
const spawn = [{ type: "createTokens", amount: 2, token: SYNTHORIAN }] as const;
const population = {
  type: "count",
  target: {
    type: "card",
    zones: ["clash", "accessory", "clashground", "contender"],
    planets: ["Synthoria"],
  },
} as const;
export const HarmoniswornMobMentality = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  abilities: [
    {
      kind: "triggered",
      text: "On entry, create two Synthorians if all friendly Clash cards are from Synthoria.",
      trigger: { event: "enterPlay" },
      condition: allSynthoria,
      recheckConditionOnResolution: true,
      effects: spawn,
    },
    {
      kind: "triggered",
      text: "On defeat, create two Synthorians if all friendly Clash cards are from Synthoria.",
      trigger: { event: "defeated" },
      condition: allSynthoria,
      recheckConditionOnResolution: true,
      effects: spawn,
    },
    {
      kind: "static",
      text: "Gain +1/+1 per Synthoria card in play.",
      statMod: { target: { type: "self" }, attack: population, defense: population },
    },
  ],
});
