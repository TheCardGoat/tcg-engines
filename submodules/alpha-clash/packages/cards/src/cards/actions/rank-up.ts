import type { AcEffect } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { BADGE_TOKEN } from "../../authoring/tokens.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/rank-up.generated.ts";

const bonus = (amount: number): readonly AcEffect[] =>
  amount === 0
    ? []
    : [
        {
          type: "modifyStats",
          target: { type: "bound", binding: "rank-host" },
          attack: amount,
          defense: 0,
          duration: "endOfTurn",
        },
      ];
// Apply the final bonus after the optional attachment. Pre-existing Weapons do
// not count, and an impossible Badge attachment does not stop the next instruction.
const attachWeapon = (badgeAttached: number): readonly AcEffect[] => [
  {
    type: "optionalAttach",
    weapon: { type: "bound", binding: "rank-weapon" },
    host: { type: "bound", binding: "rank-host" },
    then: bonus(badgeAttached + 1),
    otherwise: bonus(badgeAttached),
  },
];

const hostTarget = {
  type: "declared",
  index: 0,
  selector: {
    type: "card",
    controller: "friendly",
    cardTypes: ["clash"],
    zones: ["clash"],
    affiliations: ["alpha-hunter"],
  },
} as const;
const weaponTarget = {
  type: "declared",
  index: 1,
  optional: true,
  selector: {
    type: "card",
    cardTypes: ["accessory"],
    subtypes: ["weapon"],
    zones: ["accessory"],
    unattached: true,
    costAtMost: 1,
  },
} as const;

export const RankUp = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is an Alpha Hunter.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["contender"],
        zones: ["contender"],
        affiliations: ["alpha-hunter"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target: hostTarget },
      then: [
        {
          type: "conditional",
          condition: { type: "targetIsLegal", target: weaponTarget, allowOmitted: true },
          then: [
            { type: "bindTarget", binding: "rank-host", target: hostTarget },
            { type: "bindTarget", binding: "rank-weapon", target: weaponTarget },
            { type: "createTokens", amount: 1, token: BADGE_TOKEN, binding: "rank-badge" },
            {
              type: "attach",
              weapon: { type: "bound", binding: "rank-badge" },
              host: { type: "bound", binding: "rank-host" },
              then: attachWeapon(1),
              otherwise: attachWeapon(0),
            },
          ],
        },
      ],
    },
  ],
});
