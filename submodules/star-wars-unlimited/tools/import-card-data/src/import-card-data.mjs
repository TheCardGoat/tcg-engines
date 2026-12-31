import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { parseArgs } from "node:util";
import { format } from "vite-plus/fmt";
import { printedAbilities, printedModes } from "./printed-abilities.mjs";
import { normalizeRulesText, abilityReview } from "./ability-review.mjs";
import { reviewMetadata, withPublisherStats } from "./metadata-review.mjs";
import { readExisting, signGenerated, unchangedGenerated } from "./existing.mjs";
import { fetchSets, asCard, asPrinting } from "./swu-db.mjs";

const toolDir = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = path.resolve(toolDir, "../../..");
const cardsPackageRoot = path.join(workspaceRoot, "packages/cards/src");
const cardDefinitionsRoot = path.join(cardsPackageRoot, "cards");

const setNumber = new Map([
  ["SOR", 1],
  ["SHD", 2],
  ["TWI", 3],
  ["JTL", 4],
  ["LOF", 5],
  ["IBH", 5.9],
  ["SEC", 6],
  ["LAW", 7],
  ["TS26", 7.5],
  ["ASH", 8],
  ["HMW", 9],
  ["IC27", 9.5],
]);
const setDirectoryPrefix = new Map([
  ["SOR", "01"],
  ["SHD", "02"],
  ["TWI", "03"],
  ["JTL", "04"],
  ["LOF", "05"],
  ["IBH", "06"],
  ["SEC", "06"],
  ["LAW", "07"],
  ["TS26", "07"],
  ["ASH", "08"],
  ["HMW", "09"],
  ["IC27", "09"],
]);

function makeSetCodeString(setCode) {
  return `${setCode.set}_${String(setCode.number).padStart(3, "0")}`;
}

function buildCardLists(cards) {
  const cardMap = [];
  const setCodeMap = {};
  const allNonLeaderCardTitlesSet = new Set();
  const playableCardTitlesSet = new Set();
  const leaderNames = [];

  for (const card of cards) {
    cardMap.push({
      id: card.id,
      internalName: card.internalName,
      title: card.title,
      subtitle: card.subtitle,
      cost: card.cost,
      rarity: card.rarity,
    });

    if (!card.types.includes("leader")) {
      allNonLeaderCardTitlesSet.add(card.title);
      if (!card.types.includes("token") && !card.types.includes("base")) {
        playableCardTitlesSet.add(card.title);
      }
    }

    if (card.types.includes("leader") && card.setId?.number != null) {
      leaderNames.push({
        name: card.title,
        id: makeSetCodeString(card.setId),
        subtitle: card.subtitle,
      });
    }

    for (const setCode of card.setCodes ?? []) {
      if (setNumber.has(setCode.set)) {
        setCodeMap[makeSetCodeString(setCode)] = card.id;
      }
    }
  }

  return {
    cardMap,
    allNonLeaderCardTitles: [...allNonLeaderCardTitlesSet].sort(),
    playableCardTitles: [...playableCardTitlesSet].sort(),
    setCodeMap,
    leaderNames,
  };
}

function stableStringify(value) {
  return JSON.stringify(value, null, 2);
}

function isEmptyValue(value) {
  return value === null || value === "" || (Array.isArray(value) && value.length === 0);
}

function stripEmptyProperties(value) {
  if (Array.isArray(value)) {
    return value.filter((item) => !isEmptyValue(item)).map((item) => stripEmptyProperties(item));
  }
  if (value !== null && typeof value === "object") {
    const result = {};
    for (const [key, val] of Object.entries(value)) {
      // An empty true branch can encode an exception to a required effect.
      if (
        isEmptyValue(val) &&
        !(key === "ifTrue" && value.type === "conditional" && Array.isArray(val))
      )
        continue;
      result[key] = stripEmptyProperties(val);
    }
    return result;
  }
  return value;
}

const cardTypeSatisfiesType = {
  base: "SwuBaseCard",
  event: "SwuEventCard",
  leader: "SwuLeaderCard",
  token: "SwuTokenCard",
  unit: "SwuUnitCard",
  upgrade: "SwuUpgradeCard",
};

function pascalCase(value) {
  return value
    .replace(/(^|[^a-zA-Z0-9]+)([a-zA-Z0-9])/g, (_match, _separator, char) => char.toUpperCase())
    .replace(/[^a-zA-Z0-9]/g, "");
}

function cardExportName(card) {
  const pascalName = card.internalName.replace(
    /(^|[^a-zA-Z0-9]+)([a-zA-Z0-9])/g,
    (_match, _separator, char) => char.toUpperCase(),
  );
  return `swu${pascalName.replace(/[^a-zA-Z0-9]/g, "")}`;
}

function collectorSuffix(card) {
  if (card.types.includes("token")) return card.setId.set + card.printings[0].collectorNumber;
  const set = pascalCase(card.setId?.set ?? "UnknownSet");
  const number = card.setId?.number == null ? "" : String(card.setId.number).replace(/\D/g, "");
  return `${set}${number}`;
}

const keywordText = {
  ambush: "Ambush",
  bounty: "Bounty",
  coordinate: "Coordinate",
  exploit: "Exploit",
  fortify: "Fortify",
  grit: "Grit",
  hidden: "Hidden",
  overwhelm: "Overwhelm",
  piloting: "Piloting",
  plot: "Plot",
  raid: "Raid",
  restore: "Restore",
  saboteur: "Saboteur",
  sentinel: "Sentinel",
  shielded: "Shielded",
  smuggle: "Smuggle",
  support: "Support",
};

const aspectNames = new Set([
  "aggression",
  "command",
  "cunning",
  "heroism",
  "vigilance",
  "villainy",
]);

function nativeCardType(card) {
  if (card.types.includes("leader")) return "leader";
  if (card.types.includes("base")) return "base";
  if (card.types.includes("event")) return "event";
  if (card.types.includes("upgrade")) return "upgrade";
  if (card.types.includes("token")) return "token";
  return "unit";
}

export function nativeAbilities(card, drafts = []) {
  const abilities = [...nativeKeywordAbilities(card), ...nativeTextAbilities(card)];
  // The legacy parser can recognize a prefix and silently drop a condition,
  // selector or second instruction. Its suggestions never enter the engine.
  for (const row of abilityReview([{ ...card, abilities }]).rows) {
    for (const source of row.unaligned) {
      const [field, line] = source.split("/");
      const text = normalizeRulesText(card[field].split(/\r?\n/)[Number(line) - 1]);
      drafts.push({ id: card.id, source, suggestion: suggestFromLine(card, text) ?? [] });
    }
  }
  return abilities;
}

function nativeKeywordAbilities(card) {
  return (card.keywords ?? [])
    .filter((keyword) => Object.hasOwn(keywordText, keyword))
    .map((keyword) => ({
      kind: "keyword",
      text: keywordText[keyword],
      keyword,
      effects: [],
    }));
}

function numberFromText(value) {
  if (!value) return 1;
  const normalized = value.toLowerCase();
  if (normalized === "a" || normalized === "an") return 1;
  return Number.parseInt(normalized, 10);
}

const tokenNameMap = new Map([
  ["battle droid", "battleDroid"],
  ["clone trooper", "cloneTrooper"],
  ["credit", "credit"],
  ["force", "force"],
  ["mandalorian", "mandalorian"],
  ["shield", "shield"],
  ["spy", "spy"],
  ["tie fighter", "tieFighter"],
  ["x-wing", "xWing"],
  ["xwing", "xWing"],
]);

function tokenFromText(value) {
  return tokenNameMap.get(value.toLowerCase());
}

function keywordFromText(value) {
  const normalized = value.toLowerCase().replace(/\s+\d+$/, "");
  return Object.hasOwn(keywordText, normalized) ? normalized : null;
}

function aspectFromText(value) {
  const normalized = value.toLowerCase().replace(/[[\]]/g, "");
  return aspectNames.has(normalized) ? normalized : null;
}

function unitTarget(controller, arena, extras = {}) {
  return {
    type: "card",
    controller,
    zones: ["groundArena", "spaceArena"],
    cardTypes: ["unit", "token"],
    ...(arena ? { arena } : {}),
    ...extras,
  };
}

const unitTraitPhraseMap = new Map([
  ["imperial", "imperial"],
  ["rebel", "rebel"],
  ["separatist", "separatist"],
  ["republic", "republic"],
  ["mandalorian", "mandalorian"],
  ["vehicle", "vehicle"],
  ["force", "force"],
  ["underworld", "underworld"],
  ["bounty hunter", "bounty hunter"],
  ["jedi", "jedi"],
  ["sith", "sith"],
  ["official", "official"],
  ["trooper", "trooper"],
  ["wookiee", "wookiee"],
]);

function traitsFromUnitPhrase(phrase) {
  return [...unitTraitPhraseMap]
    .filter(([text]) => new RegExp(`\\b${text}\\b`, "i").test(phrase))
    .map(([, trait]) => trait);
}

function attachTargetFromText(rawText) {
  const text = normalizeRulesText(rawText).replace(/\.$/, "");
  const match = text.match(/^Attach to (?:a|an) (.+)$/i);
  if (!match) return null;
  const phrase = match[1].toLowerCase();
  if (!phrase.includes("unit")) return null;
  const power = phrase.match(/with (\d+) or less power$/);
  return unitTarget(phrase.includes("friendly") ? "friendly" : "any", undefined, {
    limit: 1,
    ...(phrase.includes("non-leader") ? {} : { cardTypes: ["unit", "token", "leader"] }),
    ...(power ? { power: { operator: "lte", value: Number(power[1]) } } : {}),
    ...(phrase.includes("force") ? { traits: ["Force"] } : {}),
    ...(phrase.includes("vehicle") && !phrase.includes("non-") ? { traits: ["Vehicle"] } : {}),
    ...(phrase.includes("non-vehicle") ? { withoutTraits: ["Vehicle"] } : {}),
  });
}

function targetFromPhrase(rawPhrase) {
  const phrase = normalizeRulesText(rawPhrase)
    .replace(/\.$/, "")
    .replace(/^to /i, "")
    .replace(/^from /i, "")
    .replace(/^each /i, "all ")
    .trim();
  const lower = phrase.toLowerCase();

  if (
    lower === "this unit" ||
    lower === "it" ||
    lower === "he" ||
    lower === "she" ||
    lower === "this card"
  ) {
    return { type: "self" };
  }
  if (lower === "this event") return { type: "self" };
  if (lower === "the defender" || lower === "defender") {
    return { type: "choice", id: "defender", controller: "opponent" };
  }
  if (lower.includes("attached unit")) return { type: "attachedUnit" };
  if (lower.includes("your base")) return { type: "base", controller: "friendly" };
  if (lower.includes("enemy base") || lower.includes("opponent's base")) {
    return { type: "base", controller: "opponent" };
  }
  if (lower === "a base" || lower === "all bases" || lower === "each base") {
    return { type: "base", controller: "any" };
  }

  if (!lower.includes("non-upgrade") && /\bupgrades?\b/.test(lower)) {
    return {
      type: "card",
      controller: lower.includes("enemy") ? "opponent" : "any",
      zones: lower.includes("on a base") ? ["base"] : ["groundArena", "spaceArena", "base"],
      cardTypes: ["upgrade"],
      ...(lower.includes("non-unique") ? { unique: false } : {}),
      ...(lower.includes("condition upgrade") ? { traits: ["condition"] } : {}),
      ...(lower.includes("on a base") ? { select: true } : {}),
      ...(lower.includes("costs 3 or less") ? { cost: { operator: "lte", value: 3 } } : {}),
      limit: lower.startsWith("all ") ? undefined : 1,
    };
  }

  if (/\bresources?\b/.test(lower)) {
    return {
      type: "card",
      controller: lower.includes("opponent") ? "opponent" : "friendly",
      zones: ["resource"],
      limit: lower.startsWith("all ") ? undefined : 1,
    };
  }

  if (/\bcards?\b/.test(lower) && /\bdiscard pile\b/.test(lower)) {
    return {
      type: "card",
      controller:
        lower.includes("opponent") || lower.includes("enemy")
          ? "opponent"
          : lower.includes("your")
            ? "friendly"
            : "any",
      zones: ["discard"],
      ...(lower.includes("underworld") ? { traits: ["underworld"] } : {}),
      limit: lower.startsWith("all ") ? undefined : 1,
    };
  }

  if (/\bevents?\b/.test(lower) && /\bhand\b/.test(lower)) {
    return {
      type: "card",
      controller: lower.includes("opponent") ? "opponent" : "friendly",
      zones: ["hand"],
      cardTypes: ["event"],
      limit: lower.startsWith("all ") ? undefined : 1,
    };
  }

  if (/\bcards?\b/.test(lower) && /\bhand\b/.test(lower)) {
    return {
      type: "card",
      controller:
        lower.includes("opponent") || lower.includes("enemy")
          ? "opponent"
          : lower.includes("your")
            ? "friendly"
            : "any",
      zones: ["hand"],
      limit: lower.startsWith("all ") ? undefined : 1,
    };
  }

  if (/\bcards?\b/.test(lower) && /\bdeck\b/.test(lower)) {
    return {
      type: "card",
      controller: lower.includes("opponent") ? "opponent" : "friendly",
      zones: ["deck"],
      limit: lower.match(/\btop (\d+)\b/)
        ? Number.parseInt(lower.match(/\btop (\d+)\b/)[1], 10)
        : 1,
    };
  }

  if (lower.includes("leader unit") && !lower.includes("non-leader unit")) {
    return {
      type: "card",
      controller:
        lower.includes("enemy") || lower.includes("opponent")
          ? "opponent"
          : lower.includes("your") || lower.includes("you control") || lower.includes("friendly")
            ? "friendly"
            : "any",
      zones: ["groundArena", "spaceArena"],
      cardTypes: ["leader"],
      limit: lower.startsWith("all ") ? undefined : 1,
    };
  }

  if (lower.includes("unit") && lower.includes("hand")) {
    return {
      type: "card",
      controller:
        lower.includes("opponent") || lower.includes("enemy")
          ? "opponent"
          : lower.includes("your")
            ? "friendly"
            : "any",
      zones: ["hand"],
      cardTypes: ["unit"],
      limit: lower.startsWith("all ") ? undefined : 1,
    };
  }

  if (!lower.includes("unit")) return null;

  const controller = lower.includes("enemy")
    ? "opponent"
    : lower.includes("friendly") || lower.includes("your") || lower.includes("you control")
      ? "friendly"
      : "any";
  const arena = lower.includes("ground unit")
    ? "ground"
    : lower.includes("space unit")
      ? "space"
      : undefined;
  const hpMatch = lower.match(/(?:hp|remaining hp).*?(\d+)|(\d+)\s+or less remaining hp/i);
  const costMatch = lower.match(/costs? (\d+) or (less|more)/i);
  const traits = traitsFromUnitPhrase(lower.replace(/\bnon-\w+/g, ""));
  const withoutTraits = [...unitTraitPhraseMap]
    .filter(([name]) => lower.includes("non-" + name))
    .map(([, trait]) => trait);
  const powerMatch = lower.match(/(\d+) or (less|more) power/);
  const remainingMatch = lower.match(/(\d+) or (less|more) remaining hp/);
  const nonLeader = lower.includes("non-leader");
  const single = !lower.startsWith("all ");
  return unitTarget(controller, arena, {
    excludeSelf: lower.includes("other"),
    ...(!nonLeader ? { cardTypes: ["unit", "token", "leader"] } : {}),
    ...(withoutTraits.length ? { withoutTraits } : {}),
    ...(lower.includes("with a weakness token") ? { hasWeakness: true } : {}),
    ...(single && (nonLeader || powerMatch || remainingMatch || withoutTraits.length)
      ? { select: true }
      : {}),
    ...(powerMatch
      ? {
          power: {
            operator: powerMatch[2] === "less" ? "lte" : "gte",
            value: Number(powerMatch[1]),
          },
        }
      : {}),
    ...(remainingMatch
      ? {
          remainingHp: {
            operator: remainingMatch[2] === "less" ? "lte" : "gte",
            value: Number(remainingMatch[1]),
          },
        }
      : {}),
    limit: lower.startsWith("all ") ? undefined : 1,
    ...(traits.length > 0 ? { traits } : {}),
    ...(costMatch
      ? {
          cost: {
            operator: costMatch[2] === "less" ? "lte" : "gte",
            value: Number.parseInt(costMatch[1], 10),
          },
        }
      : {}),
    ...(hpMatch && !remainingMatch
      ? { hp: { operator: "lte", value: Number.parseInt(hpMatch[1] ?? hpMatch[2], 10) } }
      : {}),
  });
}

function parseSimpleEffects(rawText) {
  const normalizedText = normalizeRulesText(rawText);
  if (/^create a beast token$/i.test(normalizedText))
    return [{ type: "createToken", token: "beast", amount: 1 }];
  if (/^an opponent creates a beast token$/i.test(normalizedText))
    return [
      {
        type: "createToken",
        token: "beast",
        amount: 1,
        target: { type: "player", controller: "opponent" },
      },
    ];
  const text = normalizedText.replace(/^you may /i, "").replace(/^choose (?:a|an|one) /i, "");

  const deployLeaderMatch = text.match(
    /^if you control \d+ or more resources, deploy this leader/i,
  );
  if (deployLeaderMatch) {
    return [{ type: "move", target: { type: "self" }, to: "groundArena" }];
  }

  const forceTokenMatch = text.match(/^the force is with you\b/i);
  if (forceTokenMatch) {
    return [{ type: "createToken", token: "force", amount: 1 }];
  }

  const selfCannotAttackMatch = text.match(/^this unit can't attack\.?$/i);
  if (selfCannotAttackMatch) {
    return [
      {
        type: "restrictAttack",
        target: { type: "self" },
        restriction: "cannotAttack",
        duration: "continuous",
      },
    ];
  }

  const attachedUnitCannotAttackBasesMatch = text.match(/^attached unit can't attack bases\.?$/i);
  if (attachedUnitCannotAttackBasesMatch) {
    return [
      {
        type: "restrictAttack",
        target: { type: "attachedUnit" },
        restriction: "cannotAttackBases",
        duration: "continuous",
      },
    ];
  }

  const selfCombatDamageFirstMatch = text.match(
    /^while attacking, this unit deals combat damage before the defender/i,
  );
  if (selfCombatDamageFirstMatch) {
    return [{ type: "combatDamageFirst", target: { type: "self" } }];
  }

  if (/^bases can't be healed\.?$/i.test(text)) {
    return [
      {
        type: "loseHealing",
        target: { type: "base", controller: "any" },
        duration: "continuous",
      },
    ];
  }

  if (
    /^if damage would be dealt to attached unit, prevent that damage\.? if you do, defeat a shield token on it\.?$/i.test(
      text,
    )
  ) {
    return [
      {
        type: "preventDamage",
        target: { type: "attachedUnit" },
        duration: "continuous",
      },
    ];
  }

  const payResourceIfYouDoMatch = text.match(/^pay \d+ resources?\. if you do, (.+)$/i);
  if (payResourceIfYouDoMatch) {
    return parseSimpleEffects(payResourceIfYouDoMatch[1]);
  }

  const discloseIfYouDoMatch = text.match(/^disclose [^(]+(?:\s*\([^)]*\))?\. if you do, (.+)$/i);
  if (discloseIfYouDoMatch) {
    return parseSimpleEffects(discloseIfYouDoMatch[1]);
  }

  const useForceIfYouDoMatch = text.match(/^use the force(?:\s*\([^)]*\))?\. if you do, (.+)$/i);
  if (useForceIfYouDoMatch) {
    const thenEffects = parseSimpleEffects(useForceIfYouDoMatch[1]);
    return thenEffects.length > 0
      ? [{ type: "ifYouDo", doEffect: { type: "useForce" }, thenEffects }]
      : [];
  }

  const payResourcesIfYouDoMatch = text.match(
    /^you may pay \[?(\d+) resources?\]?\. if you do, (.+)$/i,
  );
  if (payResourcesIfYouDoMatch) {
    const thenEffects = parseSimpleEffects(payResourcesIfYouDoMatch[2]);
    return thenEffects.length > 0
      ? [
          {
            type: "optional",
            effects: [
              {
                type: "ifYouDo",
                doEffect: {
                  type: "payResources",
                  amount: Number.parseInt(payResourcesIfYouDoMatch[1], 10),
                },
                thenEffects,
              },
            ],
          },
        ]
      : [];
  }

  const revealFromHandIfYouDoMatch = text.match(/^reveal (.+? from your hand)\. if you do, (.+)$/i);
  if (revealFromHandIfYouDoMatch) {
    const target = targetFromPhrase(revealFromHandIfYouDoMatch[1]);
    const thenEffects = parseSimpleEffects(revealFromHandIfYouDoMatch[2]);
    if (target && thenEffects.length > 0) {
      return [
        {
          type: "ifYouDo",
          doEffect: { type: "reveal", target },
          thenEffects,
        },
      ];
    }
  }

  const choosePlayerDrawMatch = normalizedText.match(/^choose a player\. they draw (\d+) cards?$/i);
  if (choosePlayerDrawMatch) {
    return [
      {
        type: "draw",
        controller: "friendly",
        amount: Number.parseInt(choosePlayerDrawMatch[1], 10),
      },
    ];
  }

  const choosePlayerDiscardMatch = normalizedText.match(
    /^choose a player\. (?:they|that player) discards? (\d+|a) cards? from their hand/i,
  );
  if (choosePlayerDiscardMatch) {
    const amount = numberFromText(choosePlayerDiscardMatch[1]);
    return [
      {
        type: "discard",
        target: { type: "card", controller: "opponent", zones: ["hand"], limit: amount },
        amount,
      },
    ];
  }

  const chooseUnitDamageMatch = normalizedText.match(/^choose a unit\. deal (\d+) damage to it$/i);
  if (chooseUnitDamageMatch) {
    return [
      {
        type: "damage",
        amount: Number.parseInt(chooseUnitDamageMatch[1], 10),
        target: unitTarget("any", undefined, { limit: 1 }),
      },
    ];
  }

  const chooseArenaDamageMatch = normalizedText.match(
    /^choose an arena(?: \(ground or space\))?\. deal (\d+) damage to each unit in that arena$/i,
  );
  if (chooseArenaDamageMatch) {
    const amount = Number.parseInt(chooseArenaDamageMatch[1], 10);
    return [
      {
        type: "choose",
        choices: [
          {
            id: "ground",
            label: "Ground",
            effects: [{ type: "damage", amount, target: unitTarget("any", "ground") }],
          },
          {
            id: "space",
            label: "Space",
            effects: [{ type: "damage", amount, target: unitTarget("any", "space") }],
          },
        ],
      },
    ];
  }

  const chooseArenaExhaustMatch = normalizedText.match(
    /^choose an arena(?: \(ground or space\))?\. exhaust each unit in that arena$/i,
  );
  if (chooseArenaExhaustMatch) {
    return [
      {
        type: "choose",
        choices: [
          {
            id: "ground",
            label: "Ground",
            effects: [{ type: "exhaust", target: unitTarget("any", "ground") }],
          },
          {
            id: "space",
            label: "Space",
            effects: [{ type: "exhaust", target: unitTarget("any", "space") }],
          },
        ],
      },
    ];
  }

  const chooseUnitStatMatch = normalizedText.match(
    /^choose a unit(?: that entered play this phase)?\. it gets ([+-]\d+)\/([+-]\d+) for this phase$/i,
  );
  if (chooseUnitStatMatch) {
    return [
      {
        type: "modifyStats",
        target: unitTarget("any", undefined, { limit: 1 }),
        power: Number.parseInt(chooseUnitStatMatch[1], 10),
        hp: Number.parseInt(chooseUnitStatMatch[2], 10),
        duration: "phase",
      },
    ];
  }

  const chooseUnitTokenMatch = normalizedText.match(
    /^choose a unit\. give (?:(an?|\d+) experience tokens?|(?:a|\d+) shield tokens?) to (?:it|that unit)$/i,
  );
  if (chooseUnitTokenMatch) {
    const amount = numberFromText(chooseUnitTokenMatch[1]);
    if (/shield/i.test(normalizedText)) {
      return [
        {
          type: "createToken",
          token: "shield",
          amount,
          target: unitTarget("any", undefined, { limit: 1 }),
        },
      ];
    }
    return [
      {
        type: "distribute",
        mode: "experience",
        amount,
        target: unitTarget("any", undefined, { limit: 1 }),
      },
    ];
  }

  const chooseFriendlyUnitExperienceForceShieldAttackMatch = normalizedText.match(
    /^choose a friendly unit and give (\d+) experience tokens? to it\. if you control a force unit, also give a shield token to the chosen unit\. you may attack with the chosen unit\.?$/i,
  );
  if (chooseFriendlyUnitExperienceForceShieldAttackMatch) {
    const target = unitTarget("friendly", undefined, { limit: 1 });
    return [
      {
        type: "sequential",
        effects: [
          {
            type: "distribute",
            mode: "experience",
            amount: Number.parseInt(chooseFriendlyUnitExperienceForceShieldAttackMatch[1], 10),
            target,
          },
          {
            type: "conditional",
            condition: {
              type: "controlsTrait",
              controller: "friendly",
              trait: "force",
            },
            ifTrue: [{ type: "createToken", token: "shield", amount: 1, target }],
          },
          {
            type: "optional",
            effects: [
              {
                type: "attack",
                attacker: target,
                defender: { type: "base", controller: "opponent" },
              },
            ],
          },
        ],
      },
    ];
  }

  const chooseBaseHealMatch = normalizedText.match(
    /^choose a base\. heal (\d+) damage from (?:it|.+base)$/i,
  );
  if (chooseBaseHealMatch) {
    return [
      {
        type: "heal",
        amount: Number.parseInt(chooseBaseHealMatch[1], 10),
        target: { type: "base", controller: "any" },
      },
    ];
  }

  const createTokenMatch = text.match(
    /^create (?:(a|an)|(\d+)) ([a-z -]+?) tokens?(?:\b|,| and|\.)/i,
  );
  if (createTokenMatch) {
    const token = tokenFromText(createTokenMatch[3]);
    if (token) {
      return [
        {
          type: "createToken",
          token,
          amount: numberFromText(createTokenMatch[1] ?? createTokenMatch[2]),
        },
      ];
    }
  }

  const returnToHandMatch = text.match(/^return (.+?) to (?:its|their|her|his) owner's hand$/i);
  if (returnToHandMatch) {
    const target = targetFromPhrase(returnToHandMatch[1]);
    return target ? [{ type: "move", target, to: "hand" }] : [];
  }

  const returnDiscardToHandMatch = text.match(/^return (.+? from .+ discard pile) to your hand$/i);
  if (returnDiscardToHandMatch) {
    const target = targetFromPhrase(returnDiscardToHandMatch[1]);
    return target ? [{ type: "move", target, to: "hand" }] : [];
  }

  const takeControlMatch = text.match(/^take control of (.+)$/i);
  if (takeControlMatch) {
    const target = targetFromPhrase(takeControlMatch[1]);
    return target ? [{ type: "takeControl", target }] : [];
  }

  const captureMatch = text.match(
    /^(?:a friendly unit|this unit|attached unit|your base) captures? (.+?)(?: with .+| in the same arena)?$/i,
  );
  if (captureMatch) {
    const target = targetFromPhrase(captureMatch[1]);
    return target ? [{ type: "capture", target }] : [];
  }

  const attackWithMatch = text.match(/^attack with (.+?)(?:, even if .*)?$/i);
  if (attackWithMatch) {
    const target = targetFromPhrase(attackWithMatch[1]);
    return target
      ? [
          {
            type: "attack",
            attacker: target,
            defender: { type: "base", controller: "opponent" },
          },
        ]
      : [];
  }

  const lookAtOpponentHandDiscardMatch = text.match(
    /^look at an opponent's hand(?:, then name a card)? and discard (.+?) from it$/i,
  );
  if (lookAtOpponentHandDiscardMatch) {
    const discarded = lookAtOpponentHandDiscardMatch[1].toLowerCase();
    return [
      { type: "lookAt", target: { type: "player", controller: "opponent" } },
      {
        type: "discard",
        target: {
          type: "card",
          controller: "opponent",
          zones: ["hand"],
          limit: 1,
          ...(discarded.includes("unit") && !discarded.includes("non-unit")
            ? { cardTypes: ["unit"] }
            : {}),
        },
        amount: 1,
      },
    ];
  }

  const lookAtOpponentHandMatch = text.match(/^look at an opponent's hand$/i);
  if (lookAtOpponentHandMatch) {
    return [{ type: "lookAt", target: { type: "player", controller: "opponent" } }];
  }

  const lookAtTopDeckReorderMatch = text.match(
    /^look at the top (\d+) cards? of your deck\. put any number of them on the bottom of your deck and the rest on top in any order$/i,
  );
  if (lookAtTopDeckReorderMatch) {
    const amount = Number.parseInt(lookAtTopDeckReorderMatch[1], 10);
    const target = { type: "card", controller: "friendly", zones: ["deck"], limit: amount };
    return [
      {
        type: "sequential",
        effects: [
          { type: "lookAt", target },
          {
            type: "reorder",
            target,
            destination: "bottomOfDeck",
            order: "any",
          },
          {
            type: "reorder",
            target,
            destination: "topOfDeck",
            order: "any",
          },
        ],
      },
    ];
  }

  const lookAtTopDeckOptionalBottomMatch = text.match(
    /^look at the top card of your deck\. you may put it on the bottom of your deck/i,
  );
  if (lookAtTopDeckOptionalBottomMatch) {
    const target = { type: "card", controller: "friendly", zones: ["deck"], limit: 1 };
    return [
      {
        type: "sequential",
        effects: [
          { type: "lookAt", target },
          {
            type: "optional",
            effects: [
              {
                type: "reorder",
                target,
                destination: "bottomOfDeck",
                order: "any",
              },
            ],
          },
        ],
      },
    ];
  }

  const opponentDiscardsMatch = text.match(
    /^(?:an|each) opponent discards a card from their hand$/i,
  );
  if (opponentDiscardsMatch) {
    return [
      {
        type: "discard",
        target: { type: "card", controller: "opponent", zones: ["hand"], limit: 1 },
        amount: 1,
      },
    ];
  }

  const eachPlayerDiscardsMatch = text.match(/^each player discards a card from their hand$/i);
  if (eachPlayerDiscardsMatch) {
    return [
      {
        type: "discard",
        target: { type: "card", controller: "any", zones: ["hand"], limit: 2 },
        amount: 2,
      },
    ];
  }

  const eachPlayerResourcesTopDeckMatch = text.match(
    /^each player resources the top card of their deck$/i,
  );
  if (eachPlayerResourcesTopDeckMatch) {
    return [
      {
        type: "resource",
        target: { type: "card", controller: "any", zones: ["deck"], limit: 2 },
        ready: false,
      },
    ];
  }

  const resourceTopDeckMatch = text.match(
    /^(?:put|resource) the top card of your deck(?: into play)? as a resource(?: and ready it)?$/i,
  );
  if (resourceTopDeckMatch) {
    return [
      {
        type: "resource",
        target: { type: "card", controller: "friendly", zones: ["deck"], limit: 1 },
        ready: /ready it/i.test(text),
      },
    ];
  }

  const gainKeywordMatch = text.match(
    /^(?:(this unit|attached unit|each unit|each friendly unit|another friendly unit|a unit|an enemy unit) )?gains? ([a-z]+(?: \d+)?)(?: for (?:this|the) (phase|attack|round|turn))?/i,
  );
  if (gainKeywordMatch) {
    const keyword = keywordFromText(gainKeywordMatch[2]);
    const target = targetFromPhrase(gainKeywordMatch[1] ?? "this unit");
    if (keyword && target) {
      return [
        {
          type: "gainKeyword",
          target,
          keyword,
          ...(gainKeywordMatch[3] ? { duration: gainKeywordMatch[3].toLowerCase() } : {}),
        },
      ];
    }
  }

  const gainTraitMatch = text.match(
    /^(?:(this unit|attached unit|each unit|each friendly unit|friendly leaders|another friendly unit|a unit|an enemy unit) )?gains? the ([A-Za-z' -]+?) trait(?: for (?:this|the) (phase|attack|round|turn))?$/i,
  );
  if (gainTraitMatch) {
    const target = targetFromPhrase(gainTraitMatch[1] ?? "this unit");
    if (target) {
      return [
        {
          type: "gainTrait",
          target,
          trait: gainTraitMatch[2].toLowerCase(),
          ...(gainTraitMatch[3] ? { duration: gainTraitMatch[3].toLowerCase() } : {}),
        },
      ];
    }
  }

  const groupGainKeywordMatch = text.match(/^(each .+?|all .+?) gains? ([a-z]+(?: \d+)?)$/i);
  if (groupGainKeywordMatch) {
    const target = targetFromPhrase(groupGainKeywordMatch[1]);
    const keyword = keywordFromText(groupGainKeywordMatch[2]);
    if (target && keyword) {
      return [
        {
          type: "gainKeyword",
          target,
          keyword,
          duration: "continuous",
        },
      ];
    }
  }

  const giveKeywordMatch = text.match(
    /^give (.+?) ([a-z]+(?: \d+)?)(?: for (?:this|the) (phase|attack|round|turn))?$/i,
  );
  if (giveKeywordMatch) {
    const keyword = keywordFromText(giveKeywordMatch[2]);
    const target = targetFromPhrase(giveKeywordMatch[1]);
    if (keyword && target) {
      return [
        {
          type: "gainKeyword",
          target,
          keyword,
          ...(giveKeywordMatch[3] ? { duration: giveKeywordMatch[3].toLowerCase() } : {}),
        },
      ];
    }
  }

  const loseKeywordMatch = text.match(
    /^(?:(a unit|each unit|all units|enemy units|attached unit|this unit) )?loses? ([a-z]+(?: \d+)?)(?: for (?:this|the) (phase|attack|round|turn))?$/i,
  );
  if (loseKeywordMatch) {
    const keyword = keywordFromText(loseKeywordMatch[2]);
    const target = targetFromPhrase(loseKeywordMatch[1] ?? "this unit");
    if (keyword && target) {
      return [
        {
          type: "loseKeyword",
          target,
          keyword,
          ...(loseKeywordMatch[3] ? { duration: loseKeywordMatch[3].toLowerCase() } : {}),
        },
      ];
    }
  }

  const indirectDamageMatch = text.match(
    /^deal (\d+) indirect damage to (a player|the defending player|each opponent)$/i,
  );
  if (indirectDamageMatch) {
    return [
      {
        type: "indirectDamage",
        amount: Number.parseInt(indirectDamageMatch[1], 10),
        target: {
          type: "player",
          controller: indirectDamageMatch[2].toLowerCase() === "a player" ? "any" : "opponent",
        },
      },
    ];
  }

  const revealDrawUnitDiscardOthersMatch = text.match(
    /^reveal the top (\d+) cards of your deck\. draw a unit revealed this way, then discard the other revealed cards$/i,
  );
  if (revealDrawUnitDiscardOthersMatch) {
    const amount = Number.parseInt(revealDrawUnitDiscardOthersMatch[1], 10);
    return [
      {
        type: "sequential",
        effects: [
          {
            type: "reveal",
            target: { type: "card", controller: "friendly", zones: ["deck"], limit: amount },
          },
          {
            type: "search",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["deck"],
              cardTypes: ["unit"],
              limit: 1,
            },
            destination: "hand",
            reveal: false,
          },
          {
            type: "discard",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["deck"],
              limit: Math.max(0, amount - 1),
            },
            amount: Math.max(0, amount - 1),
          },
        ],
      },
    ];
  }

  const searchDrawMatch = text.match(
    /^search (?:the top \d+ cards of )?your deck for .+?(?:reveal (?:it|them), and )?draw (?:it|them)$/i,
  );
  if (searchDrawMatch) {
    return [
      {
        type: "search",
        target: { type: "card", controller: "friendly", zones: ["deck"], limit: 1 },
        destination: "hand",
        reveal: true,
      },
    ];
  }

  const searchResourceMatch = text.match(
    /^search (?:the top \d+ cards of )?your deck for .+? and resource it/i,
  );
  if (searchResourceMatch) {
    return [
      {
        type: "search",
        target: { type: "card", controller: "friendly", zones: ["deck"], limit: 1 },
        destination: "resource",
        reveal: true,
      },
    ];
  }

  const searchDiscardMatch = text.match(
    /^search (?:the top \d+ cards of )?your deck for .+? and discard (?:it|them)/i,
  );
  if (searchDiscardMatch) {
    return [
      {
        type: "search",
        target: { type: "card", controller: "friendly", zones: ["deck"], limit: 1 },
        destination: "discard",
        reveal: true,
      },
    ];
  }

  const searchPlayMatch = text.match(
    /^search (?:the top \d+ cards of )?your deck for .+?(?:reveal it, and )?play it/i,
  );
  if (searchPlayMatch) {
    return [
      {
        type: "play",
        target: { type: "card", controller: "friendly", zones: ["deck"], limit: 1 },
        free: /for free/i.test(text),
      },
    ];
  }

  const forEachFriendlyExhaustMatch = text.match(
    /^for each friendly .+ unit, exhaust an enemy unit$/i,
  );
  if (forEachFriendlyExhaustMatch) {
    return [
      {
        type: "exhaust",
        target: unitTarget("opponent", undefined, { limit: 1 }),
      },
    ];
  }

  const parseConditionalBody = (body) => {
    const optionalMatch = body.match(/^you may (.+)$/i);
    const parsed = parseSimpleEffects(optionalMatch ? optionalMatch[1] : body);
    if (parsed.length === 0) return [];
    return optionalMatch ? [{ type: "optional", effects: parsed }] : parsed;
  };

  const damagedUnitConditionalMatch = text.match(/^if you control a damaged unit, (.+)$/i);
  if (damagedUnitConditionalMatch) {
    const ifTrue = parseConditionalBody(damagedUnitConditionalMatch[1]);
    if (ifTrue.length > 0) {
      return [
        {
          type: "conditional",
          condition: {
            type: "hasTarget",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["groundArena", "spaceArena"],
              cardTypes: ["unit"],
              damaged: true,
            },
          },
          ifTrue,
        },
      ];
    }
  }

  const anotherSpaceUnitConditionalMatch = text.match(/^if you control another space unit, (.+)$/i);
  if (anotherSpaceUnitConditionalMatch) {
    const ifTrue = parseConditionalBody(anotherSpaceUnitConditionalMatch[1]);
    if (ifTrue.length > 0) {
      return [
        {
          type: "conditional",
          condition: {
            type: "hasTarget",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["spaceArena"],
              cardTypes: ["unit"],
              excludeSelf: true,
            },
          },
          ifTrue,
        },
      ];
    }
  }

  const aspectConditionalMatch = text.match(
    /^if you control (?:another |a |an )?\[?([a-z]+)\]? unit, (.+)$/i,
  );
  if (aspectConditionalMatch) {
    const aspect = aspectFromText(aspectConditionalMatch[1]);
    const ifTrue = parseSimpleEffects(aspectConditionalMatch[2]);
    if (aspect && ifTrue.length > 0) {
      return [
        {
          type: "conditional",
          condition: { type: "controlsAspect", controller: "friendly", aspect },
          ifTrue,
        },
      ];
    }
  }

  const traitConditionalMatch = text.match(
    /^if you control (another |a |an )?([a-z ]+?) unit, (.+)$/i,
  );
  if (traitConditionalMatch) {
    const traits = traitsFromUnitPhrase(traitConditionalMatch[2]);
    const ifTrue = parseSimpleEffects(traitConditionalMatch[3]);
    if (traits.length > 0 && ifTrue.length > 0) {
      return [
        {
          type: "conditional",
          condition: {
            type: "controlsTrait",
            controller: "friendly",
            trait: traits[0],
            ...(traitConditionalMatch[1]?.trim().toLowerCase() === "another"
              ? { excludeSelf: true }
              : {}),
          },
          ifTrue,
        },
      ];
    }
  }

  const initiativeConditionalMatch = text.match(/^if you have the initiative, (.+)$/i);
  if (initiativeConditionalMatch) {
    const ifTrue = parseSimpleEffects(initiativeConditionalMatch[1]);
    if (ifTrue.length > 0) {
      return [
        {
          type: "conditional",
          condition: { type: "hasInitiative", controller: "friendly" },
          ifTrue,
        },
      ];
    }
  }

  const friendlyEnemyGroundDamageMatch = text.match(
    /^deal (\d+) damage to a friendly ground unit and (\d+) damage to an enemy ground unit$/i,
  );
  if (friendlyEnemyGroundDamageMatch) {
    return [
      {
        type: "sequential",
        effects: [
          {
            type: "damage",
            amount: Number.parseInt(friendlyEnemyGroundDamageMatch[1], 10),
            target: unitTarget("friendly", "ground", { limit: 1 }),
          },
          {
            type: "damage",
            amount: Number.parseInt(friendlyEnemyGroundDamageMatch[2], 10),
            target: unitTarget("opponent", "ground", { limit: 1 }),
          },
        ],
      },
    ];
  }

  const twoEnemyUnitsDamageMatch = text.match(
    /^deal (\d+) damage to an enemy unit and (\d+) damage to another enemy unit$/i,
  );
  if (twoEnemyUnitsDamageMatch) {
    return [
      {
        type: "sequential",
        effects: [
          {
            type: "damage",
            amount: Number.parseInt(twoEnemyUnitsDamageMatch[1], 10),
            target: unitTarget("opponent", undefined, { limit: 1 }),
          },
          {
            type: "damage",
            amount: Number.parseInt(twoEnemyUnitsDamageMatch[2], 10),
            target: unitTarget("opponent", undefined, { limit: 1 }),
          },
        ],
      },
    ];
  }

  const enemyBaseAndEnemyUnitDamageMatch = text.match(
    /^deal (\d+) damage to an enemy base and (\d+) damage to an enemy unit$/i,
  );
  if (enemyBaseAndEnemyUnitDamageMatch) {
    return [
      {
        type: "sequential",
        effects: [
          {
            type: "damage",
            amount: Number.parseInt(enemyBaseAndEnemyUnitDamageMatch[1], 10),
            target: { type: "base", controller: "opponent" },
          },
          {
            type: "damage",
            amount: Number.parseInt(enemyBaseAndEnemyUnitDamageMatch[2], 10),
            target: unitTarget("opponent", undefined, { limit: 1 }),
          },
        ],
      },
    ];
  }

  const enemyBaseDamageAndBaseHealMatch = text.match(
    /^deal (\d+) damage to an enemy base and heal (\d+) damage from your base$/i,
  );
  if (enemyBaseDamageAndBaseHealMatch) {
    return [
      {
        type: "sequential",
        effects: [
          {
            type: "damage",
            amount: Number.parseInt(enemyBaseDamageAndBaseHealMatch[1], 10),
            target: { type: "base", controller: "opponent" },
          },
          {
            type: "heal",
            amount: Number.parseInt(enemyBaseDamageAndBaseHealMatch[2], 10),
            target: { type: "base", controller: "friendly" },
          },
        ],
      },
    ];
  }

  const sourcePowerDamageMatch = text.match(/^(.+?) deals damage equal to its power to (.+)$/i);
  if (sourcePowerDamageMatch) {
    const source = targetFromPhrase(sourcePowerDamageMatch[1]);
    const target = targetFromPhrase(sourcePowerDamageMatch[2]);
    return source && target ? [{ type: "damageFrom", source, target, amount: "power" }] : [];
  }

  const damagePerFriendlySpaceMatch = text.match(
    /^deal damage to (.+?) equal to the number of friendly space units$/i,
  );
  if (damagePerFriendlySpaceMatch) {
    const target = targetFromPhrase(damagePerFriendlySpaceMatch[1]);
    return target
      ? [
          {
            type: "damagePer",
            target,
            per: "targetCount",
            count: unitTarget("friendly", "space", { limit: undefined }),
          },
        ]
      : [];
  }

  const damagePerCardsInHandMatch = text.match(
    /^deal damage to (.+?) equal to the number of cards in your hand$/i,
  );
  if (damagePerCardsInHandMatch) {
    const target = targetFromPhrase(damagePerCardsInHandMatch[1]);
    return target
      ? [
          {
            type: "damagePer",
            target,
            per: "cardsInHand",
            controller: "friendly",
          },
        ]
      : [];
  }

  const healAndShieldMatch = text.match(
    /^heal (?:up to )?(\d+) damage (?:from|to) (.+?) and give (?:a|\d+) shield tokens? to it$/i,
  );
  if (healAndShieldMatch) {
    const target = targetFromPhrase(healAndShieldMatch[2]);
    return target
      ? [
          {
            type: "sequential",
            effects: [
              { type: "heal", amount: Number.parseInt(healAndShieldMatch[1], 10), target },
              { type: "createToken", token: "shield", amount: 1, target },
            ],
          },
        ]
      : [];
  }

  const readyAndShieldMatch = text.match(/^ready (.+?) and give (?:a|\d+) shield tokens? to it$/i);
  if (readyAndShieldMatch) {
    const target = targetFromPhrase(readyAndShieldMatch[1]);
    return target
      ? [
          {
            type: "sequential",
            effects: [
              { type: "ready", target },
              { type: "createToken", token: "shield", amount: 1, target },
            ],
          },
        ]
      : [];
  }

  const healAndExperienceMatch = text.match(
    /^heal (?:up to )?(\d+) damage (?:from|to) (.+?) and give (?:an?|\d+) experience tokens? to it$/i,
  );
  if (healAndExperienceMatch) {
    const target = targetFromPhrase(healAndExperienceMatch[2]);
    return target
      ? [
          {
            type: "sequential",
            effects: [
              { type: "heal", amount: Number.parseInt(healAndExperienceMatch[1], 10), target },
              { type: "distribute", mode: "experience", amount: 1, target },
            ],
          },
        ]
      : [];
  }

  const resourceSelfMatch = text.match(
    /^put this (?:unit|event|card) into play as a resource(?: and ready it)?$/i,
  );
  if (resourceSelfMatch) {
    return [
      {
        type: "resource",
        target: { type: "self" },
        ready: /ready it/i.test(text),
      },
    ];
  }

  const opponentReadyResourceMatch = text.match(/^(?:each|an) opponent may ready a resource$/i);
  if (opponentReadyResourceMatch) {
    return [
      {
        type: "optional",
        effects: [
          {
            type: "ready",
            target: {
              type: "card",
              controller: "opponent",
              zones: ["resource"],
              limit: 1,
            },
          },
        ],
      },
    ];
  }

  if (
    /\b(if|and|for each|equal to|divided as|pay any number|look at|capture|return up to)\b/i.test(
      text,
    )
  ) {
    return [];
  }

  const drawMatch = text.match(/^draw (?:(a) card|(\d+) cards?)/i);
  if (drawMatch) {
    return [
      {
        type: "draw",
        controller: "friendly",
        amount: numberFromText(drawMatch[1] ?? drawMatch[2]),
      },
    ];
  }

  const damageMatch = text.match(/^deal (\d+) damage to (.+)$/i);
  if (damageMatch) {
    const target = targetFromPhrase(damageMatch[2]);
    return target ? [{ type: "damage", amount: Number.parseInt(damageMatch[1], 10), target }] : [];
  }

  const healMatch = text.match(/^heal (?:up to )?(\d+) damage (?:from|to) (.+)$/i);
  if (healMatch) {
    const target = targetFromPhrase(healMatch[2]);
    return target ? [{ type: "heal", amount: Number.parseInt(healMatch[1], 10), target }] : [];
  }

  const exhaustMatch = text.match(/^exhaust (.+)$/i);
  if (exhaustMatch) {
    const target = targetFromPhrase(exhaustMatch[1]);
    return target ? [{ type: "exhaust", target }] : [];
  }

  const readyMatch = text.match(/^ready (.+)$/i);
  if (readyMatch) {
    const target = targetFromPhrase(readyMatch[1]);
    return target ? [{ type: "ready", target }] : [];
  }

  const opponentChoosesDefeatMatch = text.match(
    /^an opponent chooses a (non-leader )?unit they control\. defeat that unit$/i,
  );
  if (opponentChoosesDefeatMatch) {
    return [
      {
        type: "defeat",
        target: {
          type: "card",
          controller: "opponent",
          zones: ["groundArena", "spaceArena"],
          cardTypes: ["unit", "token"],
          limit: 1,
        },
      },
    ];
  }

  const defeatMatch = text.match(/^defeat (.+)$/i);
  if (defeatMatch) {
    const target = targetFromPhrase(defeatMatch[1]);
    return target ? [{ type: "defeat", target }] : [];
  }

  const discardMatch = text.match(/^discard (.+)$/i);
  if (discardMatch) {
    const target = targetFromPhrase(discardMatch[1]);
    return target ? [{ type: "discard", target, amount: target.limit ?? 1 }] : [];
  }

  const playMatch = text.match(
    /^play (.+?) from your hand(?:\s*\([^)]*\))?(?:, ignoring .*)?(?: for free)?$/i,
  );
  if (playMatch) {
    const target = targetFromPhrase(`${playMatch[1]} from your hand`);
    return target ? [{ type: "play", target, free: /for free$/i.test(text) }] : [];
  }

  const shieldMatch = text.match(/^give (a|\d+) shield tokens? to (.+)$/i);
  if (shieldMatch) {
    const target = targetFromPhrase(shieldMatch[2]);
    return target
      ? [{ type: "createToken", token: "shield", amount: numberFromText(shieldMatch[1]), target }]
      : [];
  }

  const experienceMatch = text.match(/^give (?:(an?)|(\d+)) experience tokens? to (.+)$/i);
  if (experienceMatch) {
    const target = targetFromPhrase(experienceMatch[3]);
    return target
      ? [
          {
            type: "distribute",
            mode: "experience",
            amount: numberFromText(experienceMatch[1] ?? experienceMatch[2]),
            target,
          },
        ]
      : [];
  }

  const statMatch = text.match(/^give (.+?) ([+-]\d+)\/([+-]\d+) for this phase$/i);
  if (statMatch) {
    const target = targetFromPhrase(statMatch[1]);
    return target
      ? [
          {
            type: "modifyStats",
            target,
            power: Number.parseInt(statMatch[2], 10),
            hp: Number.parseInt(statMatch[3], 10),
            duration: "phase",
          },
        ]
      : [];
  }

  const getsStatMatch = text.match(/^(.+?) gets ([+-]\d+)\/([+-]\d+) for this phase$/i);
  if (getsStatMatch) {
    const target = targetFromPhrase(getsStatMatch[1]);
    return target
      ? [
          {
            type: "modifyStats",
            target,
            power: Number.parseInt(getsStatMatch[2], 10),
            hp: Number.parseInt(getsStatMatch[3], 10),
            duration: "phase",
          },
        ]
      : [];
  }

  const getsStatsPerResourceMatch = text.match(
    /^(this unit) gets ([+-]\d+)\/([+-]\d+) for each resource you control$/i,
  );
  if (getsStatsPerResourceMatch) {
    const target = targetFromPhrase(getsStatsPerResourceMatch[1]);
    return target
      ? [
          {
            type: "modifyStatsPer",
            target,
            per: "friendlyResources",
            power: Number.parseInt(getsStatsPerResourceMatch[2], 10),
            hp: Number.parseInt(getsStatsPerResourceMatch[3], 10),
            duration: "continuous",
          },
        ]
      : [];
  }

  const getsStatsPerDamageMatch = text.match(
    /^(this unit) gets ([+-]\d+)\/([+-]\d+) for each damage on (?:it|him|her|this unit)$/i,
  );
  if (getsStatsPerDamageMatch) {
    const target = targetFromPhrase(getsStatsPerDamageMatch[1]);
    return target
      ? [
          {
            type: "modifyStatsPer",
            target,
            per: "damageOnTarget",
            power: Number.parseInt(getsStatsPerDamageMatch[2], 10),
            hp: Number.parseInt(getsStatsPerDamageMatch[3], 10),
            duration: "continuous",
          },
        ]
      : [];
  }

  const getsStatsPerOtherFriendlySpaceUnitMatch = text.match(
    /^(this unit) gets ([+-]\d+)\/([+-]\d+) for each other friendly space unit$/i,
  );
  if (getsStatsPerOtherFriendlySpaceUnitMatch) {
    const target = targetFromPhrase(getsStatsPerOtherFriendlySpaceUnitMatch[1]);
    return target
      ? [
          {
            type: "modifyStatsPer",
            target,
            per: "targetCount",
            count: {
              type: "card",
              controller: "friendly",
              zones: ["spaceArena"],
              cardTypes: ["unit"],
              excludeSelf: true,
            },
            power: Number.parseInt(getsStatsPerOtherFriendlySpaceUnitMatch[2], 10),
            hp: Number.parseInt(getsStatsPerOtherFriendlySpaceUnitMatch[3], 10),
            duration: "continuous",
          },
        ]
      : [];
  }

  const getsStatsPerOtherExhaustedFriendlyUnitMatch = text.match(
    /^(this unit) gets ([+-]\d+)\/([+-]\d+) for each other exhausted friendly unit$/i,
  );
  if (getsStatsPerOtherExhaustedFriendlyUnitMatch) {
    const target = targetFromPhrase(getsStatsPerOtherExhaustedFriendlyUnitMatch[1]);
    return target
      ? [
          {
            type: "modifyStatsPer",
            target,
            per: "targetCount",
            count: {
              type: "card",
              controller: "friendly",
              zones: ["groundArena", "spaceArena"],
              cardTypes: ["unit"],
              exhausted: true,
              excludeSelf: true,
            },
            power: Number.parseInt(getsStatsPerOtherExhaustedFriendlyUnitMatch[2], 10),
            hp: Number.parseInt(getsStatsPerOtherExhaustedFriendlyUnitMatch[3], 10),
            duration: "continuous",
          },
        ]
      : [];
  }

  const getsStatsPerTraitInDiscardMatch = text.match(
    /^(this unit) gets ([+-]\d+)\/([+-]\d+) for each ([A-Za-z -]+) unit in your discard pile$/i,
  );
  if (getsStatsPerTraitInDiscardMatch) {
    const target = targetFromPhrase(getsStatsPerTraitInDiscardMatch[1]);
    return target
      ? [
          {
            type: "modifyStatsPer",
            target,
            per: "targetCount",
            count: {
              type: "card",
              controller: "friendly",
              zones: ["discard"],
              cardTypes: ["unit"],
              traits: [getsStatsPerTraitInDiscardMatch[4].toLowerCase()],
            },
            power: Number.parseInt(getsStatsPerTraitInDiscardMatch[2], 10),
            hp: Number.parseInt(getsStatsPerTraitInDiscardMatch[3], 10),
            duration: "continuous",
          },
        ]
      : [];
  }

  const getsConstantStatsAndKeywordMatch = text.match(
    /^(.+?) gets ([+-]\d+)\/([+-]\d+) and gains ([a-z]+(?: \d+)?)$/i,
  );
  if (getsConstantStatsAndKeywordMatch) {
    const target = targetFromPhrase(getsConstantStatsAndKeywordMatch[1]);
    const keyword = keywordFromText(getsConstantStatsAndKeywordMatch[4]);
    return target && keyword
      ? [
          {
            type: "modifyStats",
            target,
            power: Number.parseInt(getsConstantStatsAndKeywordMatch[2], 10),
            hp: Number.parseInt(getsConstantStatsAndKeywordMatch[3], 10),
            duration: "continuous",
          },
          {
            type: "gainKeyword",
            target,
            keyword,
            duration: "continuous",
          },
        ]
      : [];
  }

  const getsConstantStatMatch = text.match(/^(.+?) gets ([+-]\d+)\/([+-]\d+)$/i);
  if (getsConstantStatMatch) {
    const target = targetFromPhrase(getsConstantStatMatch[1]);
    return target
      ? [
          {
            type: "modifyStats",
            target,
            power: Number.parseInt(getsConstantStatMatch[2], 10),
            hp: Number.parseInt(getsConstantStatMatch[3], 10),
            duration: "continuous",
          },
        ]
      : [];
  }

  const selfStatMatch = text.match(/^this unit gets ([+-]\d+)\/([+-]\d+) for this phase$/i);
  if (selfStatMatch) {
    return [
      {
        type: "modifyStats",
        target: { type: "self" },
        power: Number.parseInt(selfStatMatch[1], 10),
        hp: Number.parseInt(selfStatMatch[2], 10),
        duration: "phase",
      },
    ];
  }

  return [];
}

function parsedAbility(kind, trigger, text, effects, optional = false) {
  const resolvedEffects = optional ? [{ type: "optional", effects }] : effects;
  return {
    kind,
    text,
    trigger: { event: trigger },
    effects: resolvedEffects,
    ...(optional ? { optional: true } : {}),
  };
}

function conditionFromWhileText(rawText) {
  const text = normalizeRulesText(rawText);
  const resourcesMatch = text.match(/^you control (\d+) or more resources$/i);
  if (resourcesMatch) {
    return {
      type: "resources",
      controller: "friendly",
      comparison: {
        operator: "gte",
        value: Number.parseInt(resourcesMatch[1], 10),
      },
    };
  }
  if (/^you have the initiative$/i.test(text)) {
    return {
      type: "hasInitiative",
      controller: "friendly",
    };
  }
  if (/^this unit is upgraded$/i.test(text)) {
    return {
      type: "sourceIsUpgraded",
    };
  }
  if (/^this unit is damaged$/i.test(text)) {
    return {
      type: "sourceIsDamaged",
    };
  }
  const baseDamageMatch = text.match(/^your base has (\d+) or more damage on it$/i);
  if (baseDamageMatch) {
    return {
      type: "baseDamage",
      controller: "friendly",
      comparison: {
        operator: "gte",
        value: Number.parseInt(baseDamageMatch[1], 10),
      },
    };
  }
  const aspectControlMatch = text.match(/^you control another \[?([a-z]+)\]? unit$/i);
  if (aspectControlMatch) {
    const aspect = aspectFromText(aspectControlMatch[1]);
    if (aspect) {
      return {
        type: "controlsAspect",
        controller: "friendly",
        aspect,
        excludeSelf: true,
      };
    }
  }
  const traitControlMatch = text.match(/^you control another ([a-z ]+?) unit$/i);
  if (traitControlMatch) {
    const traits = traitsFromUnitPhrase(traitControlMatch[1]);
    if (traits.length > 0) {
      return {
        type: "controlsTrait",
        controller: "friendly",
        trait: traits[0],
        excludeSelf: true,
      };
    }
  }
  const traitUnitOrUpgradeControlMatch = text.match(
    /^you control a ([a-z ]+?) unit or (?:a \1 )?upgrade$/i,
  );
  if (traitUnitOrUpgradeControlMatch) {
    const traits = traitsFromUnitPhrase(traitUnitOrUpgradeControlMatch[1]);
    if (traits.length > 0) {
      return {
        type: "controlsTrait",
        controller: "friendly",
        trait: traits[0],
      };
    }
  }
  return null;
}

function constantAbilityFromLine(normalizedLine) {
  const whileMatch = normalizedLine.match(/^While (.+?), (.+)$/i);
  if (!whileMatch) {
    const effects = parseSimpleEffects(normalizedLine.replace(/\.$/, ""));
    if (
      effects.length > 0 &&
      effects.every(
        (effect) =>
          (effect.type === "modifyStats" ||
            effect.type === "gainKeyword" ||
            effect.type === "gainTrait") &&
          (effect.duration === undefined || effect.duration === "continuous"),
      )
    ) {
      return [
        {
          kind: "constant",
          text: normalizedLine,
          effects,
        },
      ];
    }
    return null;
  }
  const condition = conditionFromWhileText(whileMatch[1]);
  if (!condition) return null;
  const firstSentence = whileMatch[2].split(/(?<=\.)\s+/)[0]?.replace(/\.$/, "") ?? "";
  const effects = parseSimpleEffects(firstSentence);
  if (effects.length === 0) return null;
  return [
    {
      kind: "constant",
      text: normalizedLine,
      conditions: [condition],
      effects,
    },
  ];
}

function abilityFromLine(card, line) {
  const normalizedLine = normalizeRulesText(line);
  const parsed = printedAbilities(card, normalizedLine);
  if (parsed) return parsed;
  const deployment = normalizedLine.match(
    /^Epic Action: If you control (\d+) or more resources, deploy this leader\.(?: \(Flip (him|her|it), ready \2, and move \2 to the (?:ground|space) arena\.\))?$/i,
  );
  if (card.cardType === "leader" && deployment)
    return [
      {
        kind: "action",
        trigger: { event: "epicAction" },
        text: normalizedLine,
        conditions: [
          {
            type: "resources",
            controller: "friendly",
            comparison: { operator: "gte", value: Number(deployment[1]) },
          },
        ],
        effects: [
          {
            type: "move",
            target: { type: "self" },
            to: card.arena === "space" ? "spaceArena" : "groundArena",
          },
        ],
      },
    ];
  // Multi-sentence effects must keep their selected instance through resolution.
  const played = (effects, optional = false) => [
    parsedAbility("triggered", "played", normalizedLine, effects, optional),
  ];
  const chosen = (controller, arena, extras = {}) =>
    unitTarget(controller, arena, { select: true, limit: 1, ...extras });
  if (
    /^When Played: Choose an enemy ground unit\. While this unit is in play, the chosen unit gets -3\/-0\.$/i.test(
      normalizedLine,
    )
  ) {
    return played([
      {
        type: "modifyStats",
        target: chosen("opponent", "ground", { cardTypes: ["unit", "token", "leader"] }),
        power: -3,
        hp: 0,
        duration: "whileSourceInPlay",
      },
    ]);
  }
  if (
    /^Defeat a non-leader unit\. Deal damage to your base equal to that unit's power\.$/i.test(
      normalizedLine,
    )
  ) {
    return played([{ type: "defeat", target: chosen("any"), damageOwnBaseByPower: true }]);
  }
  if (
    /^When Played: You may take control of an enemy non-leader unit that costs 3 or less\. If you do, give 2 Weakness tokens to it\.$/i.test(
      normalizedLine,
    )
  ) {
    return played(
      [
        {
          type: "takeControl",
          target: chosen("opponent", undefined, { cost: { operator: "lte", value: 3 } }),
          weakness: 2,
        },
      ],
      true,
    );
  }
  if (
    /^When Played: Take control of an enemy non-leader unit with a Weakness token on it\. At the start of the next regroup phase, its owner takes control of it\.$/i.test(
      normalizedLine,
    )
  ) {
    return played([
      {
        type: "takeControl",
        target: chosen("opponent", undefined, { hasWeakness: true }),
        untilRegroup: true,
      },
    ]);
  }
  const beast = { type: "createToken", token: "beast", amount: 1 };
  if (/^Create 2 Beast tokens and ready 1 of them\.$/i.test(normalizedLine)) {
    return played([{ ...beast, amount: 2, ready: 1 }]);
  }
  if (/^On Attack: Create a Beast token and ready it\.$/i.test(normalizedLine)) {
    return [parsedAbility("triggered", "attack", normalizedLine, [{ ...beast, ready: 1 }])];
  }
  if (
    /^When Played: Create a Beast token and heal 2 damage from your base\.$/i.test(normalizedLine)
  ) {
    return played([
      beast,
      { type: "heal", target: { type: "base", controller: "friendly" }, amount: 2 },
    ]);
  }
  if (
    /^When Played: Create a Beast token and deal 1 damage to an enemy unit\.$/i.test(normalizedLine)
  ) {
    return played([
      beast,
      {
        type: "damage",
        target: chosen("opponent", undefined, { cardTypes: ["unit", "token", "leader"] }),
        amount: 1,
      },
    ]);
  }
  if (
    /^When Played: Create a Beast token\. Then, give a Weakness token to a friendly unit\.$/i.test(
      normalizedLine,
    )
  ) {
    return played([
      beast,
      {
        type: "createToken",
        token: "weakness",
        target: chosen("friendly", undefined, { cardTypes: ["unit", "token", "leader"] }),
      },
    ]);
  }
  const weakness = normalizedLine.match(
    /^When (Played|Defeated): You may give a Weakness token to a unit\.$/i,
  );
  if (weakness) {
    return [
      parsedAbility(
        "triggered",
        weakness[1].toLowerCase(),
        normalizedLine,
        [
          {
            type: "createToken",
            token: "weakness",
            target: chosen("any", undefined, { cardTypes: ["unit", "token", "leader"] }),
          },
        ],
        true,
      ),
    ];
  }

  const attachTarget =
    card.cardType === "upgrade" &&
    /^Attach to a (?:(?:non-Vehicle|non-leader) )?unit(?: with \d+ or less power)?\.$/i.test(
      normalizedLine,
    )
      ? attachTargetFromText(normalizedLine)
      : null;
  if (attachTarget) {
    return [
      {
        kind: "constant",
        text: normalizedLine,
        target: attachTarget,
        effects: [],
      },
    ];
  }
  const shieldReplacementMatch = normalizedLine.match(
    /^If damage would be dealt to attached unit, prevent that damage\.? If you do, defeat a Shield token on it\.?$/i,
  );
  if (shieldReplacementMatch) {
    return [
      {
        kind: "constant",
        text: "Attach to a unit.",
        target: unitTarget("any", undefined, { limit: 1 }),
        effects: [],
      },
      {
        kind: "replacement",
        text: normalizedLine,
        trigger: { event: "replacement" },
        effects: parseSimpleEffects(normalizedLine),
      },
    ];
  }
  return undefined;
}

function suggestFromLine(card, normalizedLine) {
  const constantAbility = constantAbilityFromLine(normalizedLine);
  if (constantAbility) return constantAbility;
  const combinedPlayedAttackMatch = normalizedLine.match(/^When Played\/On Attack:\s*(.+)$/i);
  const combinedPlayedDefeatedMatch = normalizedLine.match(/^When Played\/When Defeated:\s*(.+)$/i);
  const combinedAttackDefeatedMatch = normalizedLine.match(/^On Attack\/When Defeated:\s*(.+)$/i);
  const friendlyForceAttackMatch = normalizedLine.match(
    /^When a friendly Force unit attacks:\s*(.+)$/i,
  );
  const deployLeaderMatch = normalizedLine.match(/^When you deploy a leader:\s*(.+)$/i);
  const triggerMatch = normalizedLine.match(/^(When Played|On Attack):\s*(.+)$/i);
  const attackedMatch = normalizedLine.match(/^When this unit is attacked:\s*(.+)$/i);
  const unitDefeatedMatch = normalizedLine.match(
    /^When (?:an?|another) (?:enemy|friendly) unit is defeated:\s*(.+)$/i,
  );
  const defeatedMatch = normalizedLine.match(/^When Defeated:\s*(.+)$/i);
  const actionMatch = normalizedLine.match(
    /^(?:Coordinate\s+-\s+)?(Epic Action|Action)(?:\s*\[[^\]]+\])?:\s*(.+)$/i,
  );
  const attackExhaustedDefenderDamageMatch = normalizedLine.match(
    /^On Attack:\s*If this unit is attacking an exhausted unit that didn't enter play this (?:round|phase), deal (\d+) damage to the defender\.?$/i,
  );
  if (attackExhaustedDefenderDamageMatch) {
    return [
      {
        kind: "triggered",
        text: normalizedLine,
        trigger: { event: "attack" },
        conditions: [{ type: "attackDefender", exhausted: true, playedThisPhase: false }],
        effects: [
          {
            type: "damage",
            amount: Number.parseInt(attackExhaustedDefenderDamageMatch[1], 10),
            target: { type: "choice", id: "defender" },
          },
        ],
      },
    ];
  }
  const attackIfSourceUpgradedMatch = normalizedLine.match(
    /^On Attack:\s*If this unit is upgraded, (.+)$/i,
  );
  if (attackIfSourceUpgradedMatch) {
    const effectText = attackIfSourceUpgradedMatch[1].replace(/\.$/, "");
    const optional = /^you may\b/i.test(effectText);
    const effects = parseSimpleEffects(effectText);
    if (effects.length > 0) {
      return [
        {
          ...parsedAbility("triggered", "attack", normalizedLine, effects, optional),
          conditions: [{ type: "sourceIsUpgraded" }],
        },
      ];
    }
  }
  const isPlayableEventText = card.cardType === "event" && !/^[^:]+:/.test(normalizedLine);
  let body = "";
  if (deployLeaderMatch) body = deployLeaderMatch[1];
  else if (friendlyForceAttackMatch) body = friendlyForceAttackMatch[1];
  else if (combinedPlayedAttackMatch) body = combinedPlayedAttackMatch[1];
  else if (combinedPlayedDefeatedMatch) body = combinedPlayedDefeatedMatch[1];
  else if (combinedAttackDefeatedMatch) body = combinedAttackDefeatedMatch[1];
  else if (attackedMatch) body = attackedMatch[1];
  else if (unitDefeatedMatch) body = unitDefeatedMatch[1];
  else if (defeatedMatch) body = defeatedMatch[1];
  else if (triggerMatch) body = triggerMatch[2];
  else if (actionMatch) body = actionMatch[2];
  else if (isPlayableEventText) body = normalizedLine;
  if (!body) return null;
  const normalizedBody = body.replace(/\.$/, "");
  const firstSentence = body.split(/(?<=\.)\s+/)[0]?.replace(/\.$/, "") ?? "";
  const effectText =
    /^(?:use the force|you may pay \d+ resources?\.|you may reveal .+?\. if you do|an opponent chooses .+?\. defeat that unit)/i.test(
      normalizedBody,
    )
      ? normalizedBody
      : firstSentence;
  const optional = /^you may\b/i.test(effectText);
  let effects = parseSimpleEffects(effectText);
  if (effects.length === 0 && /^choose (?:a|an|one|up to \d+)/i.test(firstSentence)) {
    effects = parseSimpleEffects(normalizedBody);
  }
  if (effects.length === 0) return null;

  if (card.cardType === "leader" && actionMatch?.[1] === "Epic Action" && card.arena === "space") {
    for (const effect of effects)
      if (effect.type === "move" && effect.target.type === "self") effect.to = "spaceArena";
  }
  if (deployLeaderMatch) {
    return [parsedAbility("triggered", "deployed", normalizedLine, effects, optional)];
  }
  if (combinedPlayedAttackMatch) {
    return [
      parsedAbility("triggered", "played", normalizedLine, effects, optional),
      parsedAbility("triggered", "attack", normalizedLine, effects, optional),
    ];
  }
  if (friendlyForceAttackMatch) {
    return [
      {
        ...parsedAbility("triggered", "attack", normalizedLine, effects, optional),
        conditions: [
          {
            type: "hasTarget",
            target: {
              type: "choice",
              id: "attacker",
              controller: "friendly",
              traits: ["Force"],
            },
          },
        ],
      },
    ];
  }
  if (combinedPlayedDefeatedMatch) {
    return [
      parsedAbility("triggered", "played", normalizedLine, effects, optional),
      parsedAbility("triggered", "defeated", normalizedLine, effects, optional),
    ];
  }
  if (combinedAttackDefeatedMatch) {
    return [
      parsedAbility("triggered", "attack", normalizedLine, effects, optional),
      parsedAbility("triggered", "defeated", normalizedLine, effects, optional),
    ];
  }
  if (unitDefeatedMatch) {
    return [parsedAbility("triggered", "defeated", normalizedLine, effects, optional)];
  }
  if (attackedMatch) {
    return [parsedAbility("triggered", "attacked", normalizedLine, effects, optional)];
  }
  if (defeatedMatch) {
    return [parsedAbility("triggered", "defeated", normalizedLine, effects, optional)];
  }
  if (actionMatch) {
    const trigger = actionMatch[1].toLowerCase() === "epic action" ? "epicAction" : "action";
    return [parsedAbility("action", trigger, normalizedLine, effects, optional)];
  }
  const trigger = triggerMatch?.[1].toLowerCase() === "on attack" ? "attack" : "played";
  return [parsedAbility("triggered", trigger, normalizedLine, effects, optional)];
}

function nativeTextAbilities(card) {
  const textParts = [card.text, card.deployBox, card.epicAction];
  const abilities = [];
  const seen = new Set();
  for (const [part, textPart] of textParts.entries()) {
    if (!textPart) continue;
    const face = card.cardType === "leader" ? (part === 1 ? "leaderUnit" : "leader") : undefined;
    const modes = printedModes(textPart);
    if (modes) {
      abilities.push(...modes.map((ability) => (face ? { ...ability, face } : ability)));
      continue;
    }
    for (const line of String(textPart).split(/\n+/)) {
      const lineAbilities = abilityFromLine(card, line);
      if (!lineAbilities) continue;
      for (const ability of lineAbilities) {
        const key = `${face}:${ability.trigger?.event ?? ability.kind}:${ability.text}`;
        if (seen.has(key)) continue;
        seen.add(key);
        abilities.push(face ? { ...ability, face } : ability);
      }
    }
  }
  return abilities;
}

function safeFileSegment(value) {
  return value.replace(/[^a-zA-Z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
}

function baseCardDefinitionRelativePath(card) {
  const set = card.relativePath
    ? card.relativePath.split("/")[0]
    : card.setId?.set
      ? `${setDirectoryPrefix.get(card.setId.set) ?? "00"}_${card.setId.set}`
      : "unmapped-set";
  const type = card.cardType === "token" ? "tokens" : `${card.cardType}s`;
  return `${set}/${type}/${safeFileSegment(card.internalName)}${card.cardType === "token" ? "-" + card.printings[0].collectorNumber.toLowerCase() : ""}.ts`;
}

function cardSortValue(card) {
  const set = card.setId?.set ?? "";
  const setOrder = setNumber.get(set) ?? 999;
  const number = card.setId?.number ?? 9999;
  return [setOrder, set, number, card.cardType, card.internalName, card.id];
}

function compareCards(a, b) {
  const aSort = cardSortValue(a);
  const bSort = cardSortValue(b);
  for (const [index, aValue] of aSort.entries()) {
    const bValue = bSort[index];
    if (aValue < bValue) return -1;
    if (aValue > bValue) return 1;
  }
  return 0;
}

const header = "// Generated by tools/import-card-data. Do not edit manually.";
async function prepare(files, pathName, source, previous, generated = false) {
  const { code: formatted, errors } = await format(pathName, source);
  const code = generated ? signGenerated(formatted) : formatted;
  if (errors.length)
    throw new Error("Formatting failed for " + pathName + ": " + JSON.stringify(errors));
  if (previous === undefined) {
    try {
      previous = await fs.readFile(pathName, "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  if (code !== previous) files.set(pathName, { code, previous });
}

function newDefinition(card, drafts) {
  const type = cardTypeSatisfiesType[card.cardType];
  if (!type) throw new Error("Unsupported card type " + card.cardType);
  const name = cardExportName(card);
  const data = stripEmptyProperties({ ...card, abilities: nativeAbilities(card, drafts) });
  return [
    header,
    `import type { ${type} } from "@tcg/star-wars-unlimited-types";`,
    "",
    `export const ${name} = ${stableStringify(data)} satisfies ${type};`,
    "",
    `export default ${name};`,
  ].join("\n");
}

function barrel(cards, paths, existing) {
  const imports = [header, 'import type { SwuCard } from "@tcg/star-wars-unlimited-types";'];
  const exports = [];
  const names = [];
  const used = new Set([...existing.values()].map((e) => e.exportName).filter(Boolean));
  for (const card of cards) {
    let name = existing.get(card.id)?.exportName;
    if (!name) {
      name = cardExportName(card);
      if (used.has(name)) name += collectorSuffix(card);
      if (used.has(name)) throw new Error("Card export collision: " + name);
      used.add(name);
    }
    names.push(name);
    const file = "./" + paths.get(card.id);
    imports.push(`import ${name} from "${file}";`);
    exports.push(`export { default as ${name} } from "${file}";`);
  }
  return [
    ...imports,
    "",
    "// A rest parameter checks each definition without inferring an unrepresentable union.",
    "function defineCards(...cards: SwuCard[]): readonly SwuCard[] { return cards; }",
    `export const allCardDefinitions = defineCards(${names.join(", ")});`,
    "",
    ...exports,
  ].join("\n");
}

function catalog(cards) {
  const lists = buildCardLists(cards);
  return [
    header,
    'import type { SwuCardCatalog } from "@tcg/star-wars-unlimited-types";',
    'import { allCardDefinitions } from "./cards/index.ts";',
    "",
    `export const cardCatalogData = {
      cards: allCardDefinitions,
      cardMap: ${stableStringify(lists.cardMap)},
      allNonLeaderCardTitles: ${stableStringify(lists.allNonLeaderCardTitles)},
      playableCardTitles: ${stableStringify(lists.playableCardTitles)},
      setCodeMap: ${stableStringify(lists.setCodeMap)},
      leaderNames: ${stableStringify(lists.leaderNames)},
    } as const satisfies SwuCardCatalog;`,
    "",
    "export const allCards = cardCatalogData.cards;",
    ...Object.keys(lists).map((key) => `export const ${key} = cardCatalogData.${key};`),
    "",
  ].join("\n");
}

async function main() {
  const { values: options } = parseArgs({
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: {
      check: { type: "boolean" },
      input: { type: "string" },
      snapshot: { type: "string" },
      report: { type: "string" },
    },
  });
  if (options.input && options.snapshot) throw new Error("Use either --input or --snapshot");
  const sets = await fetchSets(options);
  const existing = await readExisting(cardDefinitionsRoot);
  const incoming = new Map(sets.flatMap((s) => [...s.parents]));
  const removed = [...existing.keys()].filter((id) => !incoming.has(id));
  if (removed.length) throw new Error("Refusing to remove existing cards: " + removed.join(", "));
  const paths = new Map();
  const files = new Map();
  const rows = [];
  const report = {
    abilityDrafts: [],
    created: [],
    addedVariants: [],
    metadataDifferences: [],
    equivalentNotation: [],
    publisherChecks: [],
    retainedVariants: [],
  };
  const owned = new Map([...incoming.values()].map(({ row }) => [asPrinting(row).id, row.cid]));
  const sourceIds = new Set(
    [...incoming.values()].flatMap(({ row, variants }) => [
      asPrinting(row).id,
      ...variants.map((v) => v.cid),
    ]),
  );
  const seen = new Set();
  for (const [id, { row, variants }] of incoming) {
    const current = existing.get(id);
    const card = current?.card ?? asCard(row);
    const managed = !current || unchangedGenerated(current.source);
    const metadata = managed ? withPublisherStats(asCard(row), row) : card;
    if (
      managed &&
      (metadata.internalName !== card.internalName || metadata.cardType !== card.cardType)
    )
      throw new Error("Identity change requires review: " + id);
    const token = card.types.includes("token");
    if (
      card.setId.set !== row.Set ||
      (!token && card.setId.number !== Number(row.Number)) ||
      token !== row.Number.startsWith("T") ||
      !card.printings.some((p) => p.id === asPrinting(row).id)
    )
      throw new Error("Changed primary printing for " + id);
    if (!current) report.created.push(id);
    {
      const { fields, notation, reviewed } = reviewMetadata(current ? card : metadata, row);
      const printing = { id, set: row.Set, number: row.Number };
      if (fields.length) report.metadataDifferences.push({ ...printing, fields });
      if (notation.length) report.equivalentNotation.push({ ...printing, fields: notation });
      if (reviewed) report.publisherChecks.push({ ...printing, ...reviewed });
    }
    // Older Strapi exports repeated some reprints under two cards with
    // different art. Keep the primary record for each physical printing.
    const printings = card.printings.filter((p) => !owned.has(p.id) || owned.get(p.id) === id);
    if (managed) {
      const byId = new Map(
        [row, ...variants].map((r) => {
          const p = asPrinting(r);
          return [p.id, p];
        }),
      );
      for (const [i, p] of printings.entries()) printings[i] = byId.get(p.id) ?? p;
    }
    const currentIds = new Set(printings.map((p) => p.id));
    for (const variant of variants) {
      if (currentIds.has(variant.cid)) continue;
      printings.push(asPrinting(variant));
      report.addedVariants.push(variant.cid);
    }
    for (const p of printings) {
      if (seen.has(p.id)) throw new Error("Duplicate printing ID " + p.id);
      if (!sourceIds.has(p.id)) report.retainedVariants.push(p.id);
      seen.add(p.id);
    }
    const next = { ...metadata, printings };
    const relativePath = current?.relativePath ?? baseCardDefinitionRelativePath(next);
    if (paths.has(id)) throw new Error("Duplicate card ID " + id);
    paths.set(id, relativePath);
    rows.push(next);
    const file = path.join(cardDefinitionsRoot, relativePath);
    if (managed)
      await prepare(
        files,
        file,
        newDefinition(next, report.abilityDrafts),
        current?.source ?? null,
        true,
      );
    else if (JSON.stringify(card.printings) !== JSON.stringify(printings))
      await prepare(files, file, current.withPrintings(printings), current.source);
  }
  if (new Set(paths.values()).size !== rows.length) throw new Error("Card path collision");
  for (const id of sourceIds) if (!seen.has(id)) throw new Error("Missing printing " + id);
  rows.sort(compareCards);
  await prepare(files, path.join(cardDefinitionsRoot, "index.ts"), barrel(rows, paths, existing));
  await prepare(files, path.join(cardsPackageRoot, "generated.ts"), catalog(rows));
  await prepare(
    files,
    path.join(toolDir, "../sources.json"),
    stableStringify(
      sets.map(({ code, parents, count, metadataSha256 }) => ({
        code,
        definitions: parents.size,
        printings: count,
        metadataSha256,
      })),
    ),
  );
  console.log(
    `${rows.length} definitions (${report.created.length} new), ${seen.size} printings (${report.addedVariants.length} new variants, ${report.retainedVariants.length} retained from prior source), ${files.size} files changed.`,
  );
  console.log(
    `${report.metadataDifferences.length} existing definitions differ from secondary metadata. Preserved local data and authored abilities. See --report for fields.`,
  );
  if (report.abilityDrafts.length)
    console.warn(
      report.abilityDrafts.length +
        " ability lines need review. Draft suggestions are excluded from play.",
    );
  if (options.report) await fs.writeFile(options.report, stableStringify(report) + "\n");
  if (options.check) {
    if (files.size)
      throw new Error("Catalog changes pending: " + [...files.keys()].slice(0, 4).join(", "));
    return;
  }
  for (const [file, { previous }] of files) {
    const source = await fs.readFile(file, "utf8").catch((e) => {
      if (e.code !== "ENOENT") throw e;
      return undefined;
    });
    if (source !== (previous ?? undefined)) throw new Error("Concurrent change to " + file);
  }
  for (const [file, { code }] of files) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, code);
  }
}

if (import.meta.main)
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
