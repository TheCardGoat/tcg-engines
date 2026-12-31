import type { AcTokenSpec } from "@tcg/alpha-clash-types";

/** Official token reference, Comprehensive Rulebook v8.0, 380.80c. */
export const BADGE_TOKEN = {
  name: "Badge",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["red"],
  attachCost: { red: 1 },
  text: "Attach: R. The attached card gets +0/+1 and can attach one additional non-token Weapon.",
  abilities: [
    {
      kind: "static",
      text: "The attached card gets +0/+1 and can attach one additional non-token Weapon.",
      statMod: { target: { type: "self" }, attack: 0, defense: 1 },
      additionalNonTokenWeaponAttachments: 1,
    },
  ],
} as const satisfies AcTokenSpec;

/** CR 380.80f, no printed affiliation. */
export const SYNTHORIAN = {
  name: "Synthorian",
  cardType: "clash",
  colors: ["green"],
  planet: "Synthoria",
  attack: 0,
  defense: 1,
} as const satisfies AcTokenSpec;

const tradeForCard = [
  { type: "sendToOblivion", target: { type: "source", zones: ["accessory"] } },
  {
    type: "conditional",
    condition: { type: "movedCountAtLeast", value: 1 },
    then: [{ type: "draw", controller: "friendly", amount: 1 }],
  },
] as const;

/** CR 380.80g. The specific resource history belongs to the player. */
export const ILLICIT_GOODS = {
  name: "Illicit Goods",
  cardType: "accessory",
  subtype: "relic",
  additionalSubtypes: ["contraband"],
  cost: { total: 2 },
  colors: [],
  abilities: [
    {
      kind: "activated",
      action: true,
      text: "Pay one resource of an unused color. Send this to Oblivion to draw.",
      cost: { kind: "resources", cost: { total: 1 } },
      colorHistory: { group: "illicit-goods", unusedOnly: true },
      effects: tradeForCard,
    },
    {
      kind: "activated",
      action: true,
      text: "Pay two resources. Send this to Oblivion to draw.",
      cost: { kind: "resources", cost: { total: 2 } },
      colorHistory: { group: "illicit-goods" },
      effects: tradeForCard,
    },
    {
      kind: "activated",
      action: true,
      text: "Discard a card to send this to Oblivion.",
      effects: [
        { type: "discard", controller: "friendly", amount: 1 },
        {
          type: "conditional",
          condition: { type: "discardedCountAtLeast", value: 1 },
          then: [{ type: "sendToOblivion", target: { type: "source", zones: ["accessory"] } }],
        },
      ],
    },
  ],
} as const satisfies AcTokenSpec;

/** 380.80b. Nova is the name, Relic is the subtype. */
export const NOVA_TOKEN = {
  name: "Nova",
  cardType: "accessory",
  subtype: "relic",
  colors: ["red"],
} as const satisfies AcTokenSpec;

/** Existing match snapshots used "Nova Relic" before the 380.80b name correction. */
export const NOVA_TOKEN_NAMES = [NOVA_TOKEN.name, "Nova Relic"] as const;

/** CR 380.80e. This Weapon has no printed attach payment. */
export const NANOSHIELD = {
  name: "Nanoshield",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["red"],
  keywords: ["exclusive"],
  effectAttachOnly: true,
  text: "Detach to prevent damage to the attached card. This Weapon cannot leave play.",
  abilities: [
    {
      kind: "static",
      text: "When the attached card would take damage, detach this and prevent that damage instead.",
      preventDamage: { target: { type: "self" }, damageType: "any", detachSource: true },
    },
    { kind: "static", text: "This card cannot leave play.", cannotLeavePlay: true },
  ],
} as const satisfies AcTokenSpec;

export const nanoshields = {
  type: "card",
  zones: ["clash", "accessory"],
  cardTypes: ["accessory"],
  subtypes: ["weapon"],
  exactNames: ["Nanoshield"],
  controller: "friendly",
} as const;
export const createNanoshield = { type: "createTokens", token: NANOSHIELD, amount: 1 } as const;
export const alphaHunterHost = {
  type: "card",
  zones: ["clash"],
  cardTypes: ["clash"],
  controller: "friendly",
  affiliations: ["alpha-hunter"],
  chosen: true,
} as const;
