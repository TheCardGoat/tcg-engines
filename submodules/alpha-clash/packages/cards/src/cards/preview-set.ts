import type { AcCardDefinition } from "@tcg/alpha-clash-types";
import { accessory, action, clashCard, clashground, contender } from "../helpers/index.ts";

/**
 * Preview fixture set ("First Clash").
 *
 * This is an original, mechanics-coverage fixture set authored for engine
 * tests and fixtures. It is NOT official Alpha Clash card data. Official card
 * ingestion should follow the scraper/parser tooling pattern used by the
 * other game submodules.
 */

export const previewContenders: readonly AcCardDefinition[] = [
  contender({
    id: "acx-contender-titan",
    name: "Tomi Titan, Tomorrow's Shield",
    colors: ["green"],
    affiliation: "alpha",
    health: 30,
    attack: 3,
    defense: 1,
    planet: "Earth",
    text: "{15} — Your Clash cards get +1/+0.",
    abilities: [
      {
        kind: "static",
        text: "{15} — Your Clash cards get +1/+0.",
        healthThreshold: 15,
        statMod: {
          target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
          attack: 1,
          defense: 0,
        },
      },
    ],
  }),
  contender({
    id: "acx-contender-warden",
    name: "Crimson Warden, Last Ember",
    colors: ["red"],
    affiliation: "alpha-hunter",
    health: 25,
    attack: 2,
    defense: 1,
    planet: "Earth",
    text: "{10} — Whenever one of your Clash cards is defeated, draw a card.",
    abilities: [
      {
        kind: "triggered",
        text: "{10} — Whenever one of your Clash cards is defeated, draw a card.",
        healthThreshold: 10,
        trigger: { event: "defeated" },
        observer: { controller: "friendly", cardTypes: ["clash"] },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  }),
];

export const previewClashCards: readonly AcCardDefinition[] = [
  clashCard({
    id: "acx-skirmisher",
    name: "Rookie Skirmisher",
    colors: ["red"],
    affiliation: "alpha",
    cost: { total: 1 },
    attack: 2,
    defense: 2,
    keywords: ["close-combat"],
    rarity: "common",
  }),
  clashCard({
    id: "acx-vanguard",
    name: "Bulwark Vanguard",
    colors: ["blue"],
    affiliation: "alpha",
    cost: { total: 3 },
    attack: 3,
    defense: 4,
    keywords: ["interception", "safeguard", "fortitude"],
    rarity: "common",
  }),
  clashCard({
    id: "acx-hawk",
    name: "Storm Hawk",
    colors: ["blue"],
    affiliation: "alpha",
    cost: { total: 2 },
    attack: 3,
    defense: 2,
    characterName: "Zephyr",
    keywords: ["flight", "observant"],
    rarity: "uncommon",
  }),
  clashCard({
    id: "acx-juggernaut",
    name: "Undying Juggernaut",
    colors: ["green"],
    affiliation: "harbinger",
    cost: { total: 5 },
    attack: 5,
    defense: 6,
    keywords: ["undisputed"],
    rarity: "rare",
  }),
  clashCard({
    id: "acx-phantom",
    name: "Slick Phantom",
    colors: ["black"],
    affiliation: "rogue",
    cost: { total: 3 },
    attack: 3,
    defense: 2,
    keywords: ["superspeed"],
    rarity: "uncommon",
  }),
  clashCard({
    id: "acx-reaper",
    name: "Grave Reaper",
    colors: ["black"],
    affiliation: "discarded",
    cost: { total: 4 },
    attack: 4,
    defense: 4,
    keywords: ["necrotic"],
    rarity: "rare",
  }),
  clashCard({
    id: "acx-breaker",
    name: "Wall Breaker",
    colors: ["red"],
    affiliation: "alpha",
    cost: { total: 4 },
    attack: 5,
    defense: 4,
    keywords: ["breakthrough"],
    rarity: "uncommon",
  }),
  clashCard({
    id: "acx-colossus",
    name: "Astonishing Colossus",
    colors: ["green"],
    affiliation: "progenitor",
    cost: { total: 6 },
    attack: 6,
    defense: 7,
    keywords: ["awe-factor"],
    keywordValues: { "awe-factor": 2 },
    rarity: "legendary",
    text: "Awe Factor 2",
  }),
  clashCard({
    id: "acx-bombardier",
    name: "Sky Bombardier",
    colors: ["blue"],
    affiliation: "alpha",
    cost: { total: 4 },
    attack: 4,
    defense: 4,
    keywords: ["barrage"],
    keywordValues: { barrage: 2 },
    rarity: "rare",
    text: "Barrage 2",
  }),
  clashCard({
    id: "acx-tormentor",
    name: "Tormenting Shade",
    colors: ["black"],
    affiliation: "discarded",
    cost: { total: 4 },
    attack: 3,
    defense: 5,
    keywords: ["torment"],
    rarity: "uncommon",
  }),
  clashCard({
    id: "acx-ambusher",
    name: "Hidden Ambusher",
    colors: ["black"],
    affiliation: "rogue",
    cost: { total: 2 },
    attack: 3,
    defense: 2,
    keywords: ["ambush"],
    counterTags: ["counter-play"],
    rarity: "uncommon",
  }),
  clashCard({
    id: "acx-hotspur",
    name: "Hotspur",
    colors: ["red"],
    affiliation: "alpha-hunter",
    cost: { total: 2 },
    attack: 2,
    defense: 4,
    keywords: ["enrage"],
    keywordValues: { enrage: 1 },
    rarity: "common",
    text: "Enrage 1",
  }),
  clashCard({
    id: "acx-lifegiver",
    name: "Gentle Lifegiver",
    colors: ["white"],
    affiliation: "alpha",
    cost: { total: 3 },
    attack: 2,
    defense: 4,
    keywords: ["recover"],
    keywordValues: { recover: 1 },
    rarity: "uncommon",
    text: "Recover 1",
  }),
  clashCard({
    id: "acx-herald",
    name: "Radiant Herald",
    colors: ["white"],
    affiliation: "progenitor",
    cost: { total: 2 },
    attack: 2,
    defense: 2,
    rarity: "common",
    abilities: [
      {
        kind: "triggered",
        text: "Enter: Deal 2 non-clash damage to each opponent's Contender.",
        trigger: { event: "enterPlay" },
        effects: [
          {
            type: "dealDamage",
            target: { type: "contender", controller: "opponent" },
            amount: 2,
            damageType: "non-clash",
          },
        ],
      },
    ],
  }),
  clashCard({
    id: "acx-exclusive-agent",
    name: "Exclusive Agent",
    colors: ["white"],
    affiliation: "alpha",
    cost: { total: 3 },
    attack: 4,
    defense: 3,
    keywords: ["exclusive"],
    rarity: "rare",
    abilities: [
      {
        kind: "triggered",
        text: "Enter: Draw a card.",
        trigger: { event: "enterPlay" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  }),
  clashCard({
    id: "acx-unstoppable-arrival",
    name: "Unstoppable Arrival",
    colors: ["black"],
    affiliation: "discarded",
    cost: { total: 4 },
    attack: 4,
    defense: 4,
    keywords: ["irrefutable"],
    rarity: "rare",
  }),
  clashCard({
    id: "acx-escalating-titan",
    name: "Escalating Titan",
    colors: ["green"],
    affiliation: "progenitor",
    cost: { total: 2, x: true },
    attack: 2,
    defense: 3,
    rarity: "uncommon",
    abilities: [
      {
        kind: "triggered",
        text: "Enter: Your Contender gains X health.",
        trigger: { event: "enterPlay" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: "x" }],
      },
    ],
  }),
  clashCard({
    id: "acx-streak-runner",
    name: "Streak Runner",
    colors: ["white"],
    affiliation: "alpha",
    cost: { total: 2 },
    attack: 2,
    defense: 2,
    rarity: "uncommon",
    abilities: [
      {
        kind: "triggered",
        text: "Enter: Put two Streak counters on this card.",
        trigger: { event: "enterPlay" },
        effects: [{ type: "addCounters", target: { type: "self" }, counter: "streak", amount: 2 }],
      },
      {
        kind: "static",
        text: "While this card has a Streak counter, it gets +2/+0.",
        condition: {
          type: "counterCount",
          counter: "streak",
          comparison: { operator: "gte", value: 1 },
        },
        statMod: { target: { type: "self" }, attack: 2, defense: 0 },
      },
    ],
  }),
  clashCard({
    id: "acx-toxic-pike",
    name: "Toxic Pike",
    colors: ["black"],
    affiliation: "rogue",
    cost: { total: 3 },
    attack: 3,
    defense: 3,
    rarity: "rare",
    abilities: [
      {
        kind: "triggered",
        text: "Whenever this card deals clash damage, put a Toxic counter on it.",
        trigger: { event: "dealtClashDamage" },
        effects: [{ type: "addCounters", target: { type: "self" }, counter: "toxic", amount: 1 }],
      },
      {
        kind: "static",
        text: "While this card has two or more Toxic counters, it gets +2/+0.",
        condition: {
          type: "counterCount",
          counter: "toxic",
          comparison: { operator: "gte", value: 2 },
        },
        statMod: { target: { type: "self" }, attack: 2, defense: 0 },
      },
    ],
  }),
  clashCard({
    id: "acx-bloodsports-champion",
    name: "Bloodsports Champion",
    colors: ["white"],
    affiliation: "alpha-hunter",
    cost: { total: 3 },
    attack: 3,
    defense: 3,
    rarity: "rare",
    abilities: [
      {
        kind: "triggered",
        text: "Trigger - Victory: Draw a card.",
        trigger: { event: "victory" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  }),
  clashCard({
    id: "acx-spell-sentinel",
    name: "Spell Sentinel",
    colors: ["white"],
    affiliation: "alpha",
    cost: { total: 1 },
    attack: 1,
    defense: 1,
    rarity: "uncommon",
    abilities: [
      {
        kind: "triggered",
        text: "Whenever you play an Action, draw a card.",
        trigger: { event: "cardPlayed", cardType: "action" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  }),
  clashCard({
    id: "acx-prism-guard",
    name: "Prism Guard",
    colors: ["red", "blue"],
    affiliation: "alpha",
    cost: { total: 2 },
    attack: 1,
    defense: 3,
    rarity: "uncommon",
  }),
];

export const previewActions: readonly AcCardDefinition[] = [
  action({
    id: "acx-solar-flare",
    name: "Preview Solar Burst",
    colors: ["red"],
    subtype: "basic",
    cost: { total: 2 },
    rarity: "common",
    effects: [
      {
        type: "dealDamage",
        target: {
          type: "card",
          cardTypes: ["clash"],
          zones: ["clash"],
          chosen: true,
        },
        amount: 3,
        damageType: "non-clash",
      },
    ],
  }),
  action({
    id: "acx-rally",
    name: "Rally the Line",
    colors: ["white"],
    subtype: "basic",
    cost: { total: 1 },
    rarity: "common",
    effects: [
      {
        type: "modifyStats",
        target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
        attack: 1,
        defense: 0,
        duration: "endOfTurn",
      },
    ],
  }),
  action({
    id: "acx-insight",
    name: "Sudden Insight",
    colors: ["blue"],
    subtype: "basic",
    cost: { total: 2 },
    rarity: "common",
    effects: [{ type: "draw", controller: "friendly", amount: 2 }],
  }),
  action({
    id: "acx-smite",
    name: "Righteous Smite",
    colors: ["white"],
    subtype: "basic",
    cost: { total: 5 },
    rarity: "rare",
    effects: [
      {
        type: "sendToOblivion",
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      },
    ],
  }),
  action({
    id: "acx-interrupt",
    name: "Tactical Interrupt",
    colors: ["blue"],
    subtype: "quick",
    cost: { total: 2 },
    counterTags: ["counter-play"],
    rarity: "uncommon",
    effects: [{ type: "draw", controller: "friendly", amount: 1 }],
  }),
  action({
    id: "acx-counterblast",
    name: "Counterblast",
    colors: ["red"],
    subtype: "quick",
    cost: { total: 2 },
    counterTags: ["counter-attack"],
    rarity: "uncommon",
    effects: [
      {
        type: "dealDamage",
        target: {
          type: "card",
          cardTypes: ["clash"],
          zones: ["clash"],
          status: "engaged",
          chosen: true,
        },
        amount: 2,
        damageType: "non-clash",
      },
    ],
  }),
  action({
    id: "acx-power-up",
    name: "Power Up!",
    colors: ["red"],
    subtype: "clash-buff",
    cost: { total: 1 },
    rarity: "common",
    effects: [
      {
        type: "modifyStats",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash", "contender"],
          zones: ["clash", "contender"],
          chosen: true,
        },
        attack: 3,
        defense: 0,
        duration: "endOfClash",
      },
    ],
  }),
  action({
    id: "acx-fortify",
    name: "Fortify!",
    colors: ["green"],
    subtype: "clash-buff",
    cost: { total: 1 },
    rarity: "common",
    effects: [
      {
        type: "modifyStats",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash", "contender"],
          zones: ["clash", "contender"],
          chosen: true,
        },
        attack: 0,
        defense: 3,
        duration: "endOfClash",
      },
    ],
  }),
  action({
    id: "acx-total-negation",
    name: "Total Negation",
    colors: ["black"],
    subtype: "quick",
    cost: { total: 2 },
    counterTags: ["counter-play"],
    rarity: "rare",
    effects: [{ type: "negate" }],
  }),
  action({
    id: "acx-hydra-strike",
    name: "Hydra Strike",
    colors: ["red"],
    subtype: "basic",
    cost: { total: 1, x: true },
    rarity: "uncommon",
    effects: [
      {
        type: "dealDamage",
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
        amount: "x",
        damageType: "non-clash",
      },
    ],
  }),
  action({
    id: "acx-prism-cannon",
    name: "Prism Cannon",
    colors: ["red", "blue"],
    subtype: "basic",
    cost: { total: 2, pips: { red: 1, blue: 1 } },
    rarity: "uncommon",
    effects: [
      {
        type: "dealDamage",
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
        amount: 2,
        damageType: "non-clash",
      },
    ],
  }),
];

export const previewAccessories: readonly AcCardDefinition[] = [
  accessory({
    id: "acx-negate-attack-trap",
    name: "Time-Out Counter",
    colors: ["blue"],
    subtype: "trap",
    cost: { total: 1 },
    counterTags: ["counter-attack"],
    rarity: "uncommon",
    effects: [{ type: "negateAttack" }],
  }),
  accessory({
    id: "acx-counterstrike-trap",
    name: "Counterstrike Trap",
    colors: ["red"],
    subtype: "trap",
    cost: { total: 2 },
    counterTags: ["counter-attack"],
    rarity: "common",
    effects: [
      {
        type: "dealDamage",
        target: {
          type: "card",
          cardTypes: ["clash"],
          zones: ["clash"],
          status: "engaged",
          chosen: true,
        },
        amount: 2,
        damageType: "non-clash",
      },
    ],
  }),
  accessory({
    id: "acx-insight-trap",
    name: "Keen Eye Trap",
    colors: ["blue"],
    subtype: "trap",
    cost: { total: 1 },
    counterTags: ["counter-play"],
    rarity: "common",
    effects: [{ type: "draw", controller: "friendly", amount: 1 }],
  }),
  accessory({
    id: "acx-power-gauntlet",
    name: "Power Gauntlet",
    colors: ["red"],
    subtype: "weapon",
    cost: { total: 2 },
    attachCost: { red: 1 },
    rarity: "uncommon",
    abilities: [
      {
        kind: "static",
        text: "Attached Clash card gets +2/+0.",
        statMod: { target: { type: "self" }, attack: 2, defense: 0 },
      },
    ],
  }),
  accessory({
    id: "acx-heart-core",
    name: "Heart Core",
    colors: ["white"],
    subtype: "relic",
    cost: { total: 3 },
    rarity: "rare",
    abilities: [
      {
        kind: "static",
        text: "Your Contender gets +0/+1.",
        statMod: {
          target: { type: "contender", controller: "friendly" },
          attack: 0,
          defense: 1,
        },
      },
    ],
  }),
  accessory({
    id: "acx-atomic-lance",
    name: "Atomic Lance",
    colors: ["red"],
    subtype: "contender-weapon",
    cost: { total: 3 },
    attachCost: { red: 1 },
    rarity: "rare",
    abilities: [
      {
        kind: "static",
        text: "Attached Contender gets +2/+0.",
        statMod: { target: { type: "self" }, attack: 2, defense: 0 },
      },
    ],
  }),
];

export const previewClashgrounds: readonly AcCardDefinition[] = [
  clashground({
    id: "acx-frontline",
    name: "Frontline Battlefield",
    colors: ["blue"],
    cost: { total: 2 },
    locationName: "Meridian City",
    planet: "Earth",
    rarity: "uncommon",
    abilities: [
      {
        kind: "static",
        text: "Your Clash cards get +0/+1.",
        statMod: {
          target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
          attack: 0,
          defense: 1,
        },
      },
    ],
  }),
  clashground({
    id: "acx-warzone",
    name: "Scorched Warzone",
    colors: ["red"],
    cost: { total: 3 },
    locationName: "Cinder Valley",
    planet: "Mars",
    rarity: "rare",
    abilities: [
      {
        kind: "static",
        text: "Opponents' Clash cards get -1/-0.",
        statMod: {
          target: { type: "card", controller: "opponent", cardTypes: ["clash"] },
          attack: -1,
          defense: 0,
        },
      },
    ],
  }),
];

export const previewSet: readonly AcCardDefinition[] = [
  ...previewContenders,
  ...previewClashCards,
  ...previewActions,
  ...previewAccessories,
  ...previewClashgrounds,
];

const MAX_CLASH_BUFF_COPIES = 2; // 2 x 2 buffs = 4 total, the rule 306.4 deck limit.

/**
 * Build a deck-legal 50-card Main Deck id list from the preview set
 * (rule 100.2a (v8.0): 50-60 legal, this fixture builds exactly 50; max four
 * copies; max four Clash Buffs; no Unrivaled cards in this set).
 * Deterministic; useful for fixtures.
 */
export function previewDeckIds(): string[] {
  const clashBuffs = previewActions.filter(
    (definition) => definition.cardType === "action" && definition.subtype === "clash-buff",
  );
  const fillers = previewSet.filter(
    (definition) =>
      definition.cardType !== "contender" && !clashBuffs.some((buff) => buff.id === definition.id),
  );
  const deckIds: string[] = [];
  for (const definition of clashBuffs) {
    for (let i = 0; i < MAX_CLASH_BUFF_COPIES; i += 1) deckIds.push(definition.id);
  }
  let fillerIndex = 0;
  while (deckIds.length < 50) {
    deckIds.push(fillers[fillerIndex % fillers.length].id);
    fillerIndex += 1;
  }
  return deckIds.slice(0, 50);
}

/** Legal 50-card preview Main Deck as definition objects. */
export function previewDeck(): AcCardDefinition[] {
  return previewDeckIds().map((id) => {
    const card = previewSet.find((candidate) => candidate.id === id);
    if (!card) throw new Error(`previewDeck: missing ${id}`);
    return card;
  });
}

function previewCard(id: string): AcCardDefinition {
  const card = previewSet.find((candidate) => candidate.id === id);
  if (!card) throw new Error(`Missing preview card ${id}`);
  return card;
}

export const titan = previewCard("acx-contender-titan");
export const warden = previewCard("acx-contender-warden");
export const skirmisher = previewCard("acx-skirmisher");
export const vanguard = previewCard("acx-vanguard");
export const hawk = previewCard("acx-hawk");
export const juggernaut = previewCard("acx-juggernaut");
export const phantom = previewCard("acx-phantom");
export const reaper = previewCard("acx-reaper");
export const breaker = previewCard("acx-breaker");
export const colossus = previewCard("acx-colossus");
export const bombardier = previewCard("acx-bombardier");
export const tormentor = previewCard("acx-tormentor");
export const ambusher = previewCard("acx-ambusher");
export const hotspur = previewCard("acx-hotspur");
export const lifegiver = previewCard("acx-lifegiver");
export const herald = previewCard("acx-herald");
export const exclusiveAgent = previewCard("acx-exclusive-agent");
export const unstoppableArrival = previewCard("acx-unstoppable-arrival");
export const escalatingTitan = previewCard("acx-escalating-titan");
export const streakRunner = previewCard("acx-streak-runner");
export const toxicPike = previewCard("acx-toxic-pike");
export const bloodsportsChampion = previewCard("acx-bloodsports-champion");
export const spellSentinel = previewCard("acx-spell-sentinel");
export const prismGuard = previewCard("acx-prism-guard");
export const solarFlare = previewCard("acx-solar-flare");
export const rally = previewCard("acx-rally");
export const insight = previewCard("acx-insight");
export const smite = previewCard("acx-smite");
export const interrupt = previewCard("acx-interrupt");
export const counterblast = previewCard("acx-counterblast");
export const powerUp = previewCard("acx-power-up");
export const fortify = previewCard("acx-fortify");
export const totalNegation = previewCard("acx-total-negation");
export const hydraStrike = previewCard("acx-hydra-strike");
export const prismCannon = previewCard("acx-prism-cannon");
export const negateAttackTrap = previewCard("acx-negate-attack-trap");
export const counterstrikeTrap = previewCard("acx-counterstrike-trap");
export const insightTrap = previewCard("acx-insight-trap");
export const powerGauntlet = previewCard("acx-power-gauntlet");
export const heartCore = previewCard("acx-heart-core");
export const atomicLance = previewCard("acx-atomic-lance");
export const frontline = previewCard("acx-frontline");
export const warzone = previewCard("acx-warzone");
