import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/moxie-vanguard-of-earth.generated.ts";

import { BADGE_TOKEN } from "../../authoring/tokens.ts";
export const MoxieVanguardOfEarth = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Create a Badge on the first defeat of a friendly Alpha Hunter Clash this turn.",
      healthThreshold: 25,
      oncePerTurn: true,
      trigger: { event: "defeated" },
      observer: { controller: "friendly", cardTypes: ["clash"], affiliations: ["alpha-hunter"] },
      effects: [{ type: "createTokens", token: BADGE_TOKEN, amount: 1, controller: "friendly" }],
    },
    {
      kind: "static",
      text: "Alpha Hunters with two Weapons have Fortitude.",
      healthThreshold: 15,
      grantKeyword: {
        keyword: "fortitude",
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          affiliations: ["alpha-hunter"],
          weaponCountAtLeast: 2,
        },
      },
    },
    {
      kind: "static",
      text: "Alpha Hunters with a Badge token get +1 attack.",
      healthThreshold: 15,
      statMod: {
        attack: 1,
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          affiliations: ["alpha-hunter"],
          attachedTokenWeaponName: "Badge",
        },
      },
    },
  ],
});
