import { matchesAffiliation } from "@tcg/alpha-clash-types";
import { getCard, officialCatalog } from "@tcg/alpha-clash-cards";
import type {
  AcAbility,
  AcCardDefinition,
  AcStatAmount,
  AcClashCard,
  AcClashgroundCard,
  AcAccessoryCard,
  AcActionCard,
  AcColor,
  AcEffect,
  AcResourceCost,
  AcCountAmount,
  AcDamageDealtAmount,
} from "@tcg/alpha-clash-types";
import { type AcPlayerDriver, isRuntimeCard, Spec, spec } from "../../testing/index.ts";

/**
 * Shared machinery for the per-card catalog sweep (spec/catalog/*). Every
 * canonical official definition is exercised through real engine commands:
 * resources are deployed over real turns, cards are played, attached, and
 * attacked with player verbs only — no fixture zone surgery.
 */

export type ParsedAbility = Exclude<AcAbility, { kind: "unparsed" }>;

/** Definitions the sweep plays: contenders are the players' heroes, never deck cards. */
export type SweepCard = AcClashCard | AcClashgroundCard | AcAccessoryCard | AcActionCard;

export const OFFICIAL_CARDS: readonly AcCardDefinition[] = officialCatalog;

const PLAYABLE_CARDS: readonly SweepCard[] = OFFICIAL_CARDS.filter(
  (definition): definition is SweepCard => definition.cardType !== "contender",
);

/** Typed per-cardType views of the playable catalog. */
export const CLASH_CARDS: readonly AcClashCard[] = PLAYABLE_CARDS.filter(
  (definition): definition is AcClashCard => definition.cardType === "clash",
);
export const ACCESSORY_CARDS: readonly AcAccessoryCard[] = PLAYABLE_CARDS.filter(
  (definition): definition is AcAccessoryCard => definition.cardType === "accessory",
);
export const CLASHGROUND_CARDS: readonly AcClashgroundCard[] = PLAYABLE_CARDS.filter(
  (definition): definition is AcClashgroundCard => definition.cardType === "clashground",
);
export const ACTION_CARDS: readonly AcActionCard[] = PLAYABLE_CARDS.filter(
  (definition): definition is AcActionCard => definition.cardType === "action",
);

export function parsedAbilities(definition: SweepCard): readonly ParsedAbility[] {
  if (definition.cardType === "action") return [];
  return (definition.abilities ?? []).filter(
    (ability): ability is ParsedAbility => ability.kind !== "unparsed",
  );
}

export function hasParsedAbilities(definition: SweepCard): boolean {
  return parsedAbilities(definition).length > 0;
}

/** Actions carry no keyword abilities; only Clash cards print them in this model. */
export function keywordsOf(definition: SweepCard): readonly string[] {
  if (definition.cardType === "action") return [];
  if (definition.cardType === "clash") return definition.keywords ?? [];
  return [];
}

/**
 * Sum of a Clash card's broadcast static stat mods that also apply to itself
 * (e.g. War, the Intensifier buffing Harbinger Clash cards "you control",
 * which includes the source). Chosen selectors only apply to supplied
 * targets, so they never self-apply.
 */
export function expectedSelfStats(definition: AcClashCard): { attack: number; defense: number } {
  let attack = 0;
  let defense = 0;
  for (const ability of parsedAbilities(definition)) {
    if (ability.kind !== "static" || !ability.statMod) continue;
    // Condition-gated statics stay dormant in a bare sweep (nothing attaches
    // to the card), so they contribute nothing to the baseline stat line —
    // except portal-closed gates, which hold in a bare sweep by default.
    if (ability.condition) {
      const gate = ability.condition;
      if (gate.type === "portal") {
        if (gate.open) continue;
      } else if (gate.type !== "always") {
        continue;
      }
    }
    const target = ability.statMod.target;
    if (target.type === "self") {
      attack += selfStatValue(ability.statMod.attack, definition);
      defense += selfStatValue(ability.statMod.defense, definition);
      continue;
    }
    if (target.type !== "card" || target.chosen || target.excludeSelf) continue;
    // This fixture never attaches a Weapon before measuring the printed body.
    if (
      target.attachedTokenWeaponName ||
      target.hasAttachedWeapon ||
      (target.weaponCountAtLeast ?? 0) > 0
    )
      continue;
    if (!(target.cardTypes ?? []).includes("clash")) continue;
    if (target.controller === "opponent") continue;
    if (
      target.nameIncludes &&
      !definition.name.toLowerCase().includes(target.nameIncludes.toLowerCase())
    )
      continue;
    if (
      target.names &&
      !target.names.some((name) => definition.name.toLowerCase().includes(name.toLowerCase()))
    )
      continue;
    const affiliations = target.affiliations;
    if (affiliations && affiliations.length > 0 && !matchesAffiliation(definition, affiliations)) {
      continue;
    }
    attack += selfStatValue(ability.statMod.attack, definition);
    defense += selfStatValue(ability.statMod.defense, definition);
  }
  return { attack, defense };
}

/**
 * Static amounts that scale with the card's own Counters settle at their
 * authored Enter value during a sweep (the Enter trigger puts the starting
 * Counters before anything reads the stat line).
 */
function selfStatValue(
  amount: AcStatAmount | AcCountAmount | AcDamageDealtAmount | undefined,
  definition: AcClashCard,
): number {
  if (amount === undefined) return 0;
  if (typeof amount === "number") return amount;
  // Count selectors and live tallies depend on board state beyond the
  // definition; the bare sweep treats them as 0.
  if ("target" in amount) return 0;
  if ("perCounter" in amount) {
    // Rule 119 - "+1/+0 for each <Counter> on it": predictable from the
    // Enter trigger's starting Counters.
    let counters = 0;
    for (const ability of parsedAbilities(definition)) {
      if (ability.kind !== "triggered" || ability.trigger.event !== "enterPlay") continue;
      for (const effect of ability.effects ?? []) {
        if (effect.type !== "addCounters" || effect.counter !== amount.perCounter) continue;
        if (effect.target.type !== "self") continue;
        counters += typeof effect.amount === "number" ? effect.amount : 0;
      }
    }
    return counters;
  }
  return 0;
}

function byId(a: AcCardDefinition, b: AcCardDefinition): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Cards that never disturb a sweep game when deployed as resources: no
 * deck-construction keyword restrictions (Bound blocks duplicate resource
 * names, Unrivaled caps deck copies) and no Clash Buff action cap.
 */
function isResourceSafe(definition: SweepCard): boolean {
  if (definition.cardType === "action" && definition.subtype === "clash-buff") return false;
  if (keywordsOf(definition).includes("unrivaled")) return false;
  if (keywordsOf(definition).includes("bound")) return false;
  return true;
}

const SAFE_CARDS: readonly SweepCard[] = PLAYABLE_CARDS.filter(isResourceSafe).sort(byId);

const CHEAP_CARDS: readonly SweepCard[] = SAFE_CARDS.filter(
  (definition) => definition.cost.total <= 3,
);

function singleColorFillers(color: AcColor): readonly SweepCard[] {
  return SAFE_CARDS.filter(
    (definition) => definition.colors.length === 1 && definition.colors[0] === color,
  );
}

/** A vanilla Clash card: no parsed abilities, keywords, or counter tags. */
function isVanillaClash(definition: SweepCard): definition is AcClashCard {
  if (definition.cardType !== "clash") return false;
  return (
    parsedAbilities(definition).length === 0 &&
    (definition.keywords?.length ?? 0) === 0 &&
    (definition.counterTags?.length ?? 0) === 0
  );
}

const VANILLA_CLASHES: readonly AcClashCard[] = PLAYABLE_CARDS.filter(isVanillaClash).sort(
  (a, b) => a.cost.total - b.cost.total || byId(a, b),
);

/** The cheapest vanilla Clash card; the standard attach host and victim. */
export const VANILLA_CLASH: AcClashCard = VANILLA_CLASHES[0];

function vanillaByType<T extends SweepCard>(cardType: SweepCard["cardType"]): T {
  const found = PLAYABLE_CARDS.filter(
    (definition) =>
      definition.cardType === cardType &&
      !(definition.cardType === "accessory" && definition.subtype === "trap") &&
      parsedAbilities(definition).length === 0 &&
      keywordsOf(definition).length === 0,
  ).sort((a, b) => a.cost.total - b.cost.total || byId(a, b));
  if (!found[0]) throw new Error(`No vanilla ${cardType} in the official catalog`);
  return found[0] as T;
}

export const VANILLA_ACCESSORY: AcAccessoryCard = vanillaByType("accessory");
export const VANILLA_CLASHGROUND: AcClashgroundCard = vanillaByType("clashground");

/** Vanilla Clash cards filtered by a predicate, cheapest/id-first. */
export function vanillaClashesWhere(
  predicate: (definition: AcClashCard) => boolean,
): readonly AcClashCard[] {
  return VANILLA_CLASHES.filter(predicate);
}

export function officialClashWithAffiliation(
  affiliation: string,
  excludeNames: ReadonlySet<string>,
): AcClashCard | undefined {
  return OFFICIAL_CARDS.filter((definition): definition is AcClashCard => {
    if (definition.cardType !== "clash") return false;
    return matchesAffiliation(definition, [affiliation]) && !excludeNames.has(definition.name);
  }).sort((a, b) => a.cost.total - b.cost.total || byId(a, b))[0];
}

export function officialClashWithoutAffiliations(
  affiliations: readonly string[],
  excludeNames: ReadonlySet<string>,
): AcClashCard | undefined {
  return OFFICIAL_CARDS.filter((definition): definition is AcClashCard => {
    if (definition.cardType !== "clash") return false;
    return !matchesAffiliation(definition, affiliations) && !excludeNames.has(definition.name);
  }).sort((a, b) => a.cost.total - b.cost.total || byId(a, b))[0];
}

export function officialCardWithKeyword(
  keyword: string,
  excludeNames: ReadonlySet<string>,
): AcClashCard | undefined {
  return OFFICIAL_CARDS.filter((definition): definition is AcClashCard => {
    if (definition.cardType !== "clash") return false;
    return (
      (definition.keywords?.includes(keyword as never) ?? false) &&
      !excludeNames.has(definition.name)
    );
  }).sort((a, b) => a.cost.total - b.cost.total || byId(a, b))[0];
}

function addPips(into: Partial<Record<AcColor, number>>, from: AcResourceCost | undefined): void {
  for (const [color, count] of Object.entries(from?.pips ?? {}) as [AcColor, number][]) {
    into[color] = (into[color] ?? 0) + count;
  }
}

/**
 * Colored pips a Weapon sweep must keep payable: attach now and detach later
 * both pay the attach cost (rules 305.6a/407.6), so plan it twice.
 */
export function attachPlanPips(definition: SweepCard, times = 2): Partial<Record<AcColor, number>> {
  const pips: Partial<Record<AcColor, number>> = {};
  if (definition.cardType !== "accessory" || !definition.attachCost) return pips;
  for (const [color, count] of Object.entries(
    definition.conditionalAttachCost?.pips ?? definition.attachCost,
  ) as [AcColor, number][]) {
    pips[color] = (pips[color] ?? 0) + count * times;
  }
  return pips;
}

export interface SweepPlan {
  /** Exactly 50 cards, deck-legal (rule 100.2a/100.4a/306.4/704.15b). */
  readonly deck: readonly SweepCard[];
  /** Stacked hand: plays first, then one resource per Resource Step. */
  readonly hand: readonly SweepCard[];
  /** One definition per Resource Step, in order. */
  readonly resourceTurns: readonly SweepCard[];
}

export interface PlanOptions {
  /** Generic payments made before the first play (e.g. opening the Portal). */
  readonly initialGeneric?: number;
  /**
   * Colored pips that must still be payable after every play (Weapon attach
   * costs), on top of the plays' own costs.
   */
  readonly attachPips?: Partial<Record<AcColor, number>>;
  /** Extra hand copies beyond the plays (e.g. a second copy to fail with). */
  readonly extraHand?: readonly SweepCard[];
}

/**
 * Build a legal 50-card deck plus a stacked hand that can pay every play's
 * cost and colored pips through real Resource Steps. Colored fillers are
 * single-color cards matching each pip color, so payment backtracking always
 * succeeds; the remaining generic need comes from any safe filler.
 */
export function planSweep(plays: readonly SweepCard[], options: PlanOptions = {}): SweepPlan {
  if (plays.length === 0) throw new Error("planSweep requires at least one play");
  const reserve = new Set(
    [...plays, ...(options.extraHand ?? [])].map((definition) => getCard(definition.id).name),
  );
  const pipNeed: Partial<Record<AcColor, number>> = {};
  let totalCost = 0;
  let totalPips = 0;
  for (const play of plays) {
    totalCost += play.cost.total;
    addPips(pipNeed, play.cost);
  }
  for (const count of Object.values(pipNeed) as number[]) totalPips += count;
  if (options.attachPips) {
    for (const [color, count] of Object.entries(options.attachPips) as [AcColor, number][]) {
      pipNeed[color] = (pipNeed[color] ?? 0) + count;
    }
  }

  const hand: SweepCard[] = [...(options.extraHand ?? []), ...plays];
  const coloredTurns: SweepCard[] = [];
  const genericTurns: SweepCard[] = [];
  const counts = new Map<string, number>();
  const countOf = (definition: SweepCard): number => counts.get(getCard(definition.id).name) ?? 0;
  const bump = (definition: SweepCard): void => {
    counts.set(getCard(definition.id).name, countOf(definition) + 1);
  };
  for (const definition of hand) bump(definition);

  const takeFillerCopies = (
    into: SweepCard[],
    candidates: readonly SweepCard[],
    copies: number,
  ): void => {
    let remaining = copies;
    for (const candidate of candidates) {
      if (remaining <= 0) break;
      if (reserve.has(getCard(candidate.id).name)) continue;
      while (remaining > 0 && countOf(candidate) < 4) {
        into.push(candidate);
        bump(candidate);
        remaining -= 1;
      }
    }
    if (remaining > 0) throw new Error(`Not enough filler variety for ${copies} copies`);
  };

  const pipEntries = Object.entries(pipNeed) as [AcColor, number][];
  let genericNeed = Math.max(0, totalCost - totalPips) + (options.initialGeneric ?? 0);
  const pipColors = new Set(pipEntries.filter(([, count]) => count > 0).map(([color]) => color));
  const disjointGenericExists = SAFE_CARDS.some((candidate) =>
    candidate.colors.every((color) => !pipColors.has(color)),
  );
  let surplusColor: AcColor | undefined;
  if (genericNeed > 0 && !disjointGenericExists && pipEntries[0]) {
    // Rainbow pips cover every color, so no filler is steal-proof: make the
    // first pip color carry the generic need as extra copies. Deployed first,
    // cost payment's first-fit scan burns exactly that surplus and every
    // other color keeps its pips intact.
    surplusColor = pipEntries[0][0];
    pipNeed[surplusColor] = (pipNeed[surplusColor] ?? 0) + genericNeed;
    genericNeed = 0;
  }

  // Generic fillers deploy first: cost payment's first-fit scan then engages
  // them, never the colored resources reserved for pip and attach payments.
  if (genericNeed > 0) {
    const genericCandidates = SAFE_CARDS.filter((candidate) =>
      candidate.colors.every((color) => !pipColors.has(color)),
    );
    takeFillerCopies(genericTurns, genericCandidates, genericNeed);
  }
  if (surplusColor !== undefined) {
    takeFillerCopies(coloredTurns, singleColorFillers(surplusColor), pipNeed[surplusColor] ?? 0);
  }
  for (const [color, count] of pipEntries) {
    if (color === surplusColor) continue;
    if (count) takeFillerCopies(coloredTurns, singleColorFillers(color), count);
  }
  // Every sweep gets at least one real Resource Step, keeping the flow uniform.
  if (genericTurns.length + coloredTurns.length === 0) {
    takeFillerCopies(genericTurns, CHEAP_CARDS, 1);
  }
  const resourceTurns = [...genericTurns, ...coloredTurns];

  const stackedHand: readonly SweepCard[] = [...hand, ...resourceTurns];
  const deck: SweepCard[] = [...hand, ...resourceTurns];
  let padIndex = 0;
  while (deck.length < 50) {
    const candidate = CHEAP_CARDS[padIndex % CHEAP_CARDS.length];
    padIndex += 1;
    if (countOf(candidate) >= 4) continue;
    deck.push(candidate);
    bump(candidate);
  }
  if (deck.length !== 50) throw new Error("planSweep failed to build a 50-card deck");
  return { deck, hand: stackedHand, resourceTurns };
}

export interface Sweep {
  readonly game: Spec;
  readonly p1: AcPlayerDriver;
  readonly p2: AcPlayerDriver;
}

/**
 * Start a validated-deck match and drive one Resource Step per planned turn
 * with real deploy commands for each side. Ends with P1 in their Primary
 * Phase, both plans fully deployed.
 */
export function startSweep(p1Plan: SweepPlan, p2Plan?: SweepPlan): Sweep {
  const game = spec({
    // These behavior sweeps use neutral preview Contenders. Restricted-card
    // construction is tested with real Contenders in v8-deck-construction.test.ts.
    validateDeck: ![...p1Plan.deck, ...(p2Plan?.deck ?? [])].some(
      (card) => card.deckRestrictions?.length,
    ),
    p1: { deck: p1Plan.deck, hand: p1Plan.hand },
    ...(p2Plan ? { p2: { deck: p2Plan.deck, hand: p2Plan.hand } } : {}),
  });
  const sweep: Sweep = { game, p1: game.playerOne, p2: game.playerTwo };
  const p2Turns = p2Plan?.resourceTurns;
  const rounds = Math.max(p1Plan.resourceTurns.length, p2Turns?.length ?? 0);
  for (let index = 0; index < rounds; index += 1) {
    deployRound(sweep, p1Plan.resourceTurns[index], p2Turns?.[index]);
  }
  sweep.p1.pass();
  return sweep;
}

/** One Resource Step per side (or an explicit pass), then both turns end. */
export function deployRound(
  sweep: Sweep,
  p1Ref?: SweepCard | "skip",
  p2Ref?: SweepCard | "skip",
): void {
  const { p1, p2 } = sweep;
  if (p1Ref && p1Ref !== "skip") p1.deploy(p1Ref);
  else p1.pass();
  p1.endTurn();
  if (p2Ref && p2Ref !== "skip") p2.deploy(p2Ref);
  else p2.pass();
  p2.endTurn();
}

/** Drain choices and pass the response window until the play fully resolves. */
export function resolvePlay(
  sweep: Sweep,
  answer: "yes" | "no" = "no",
  modalOption = 0,
  count = 0,
): void {
  const { game, p1, p2 } = sweep;
  let guard = 0;
  while (guard < 12) {
    drainChoices(game, answer, modalOption, count);
    if (game.state.responseWindow === null && game.state.standby.length === 0) break;
    if (game.state.responseWindow?.openFor === p2.playerId) p2.pass();
    else p1.pass();
    guard += 1;
  }
  drainChoices(game, answer, modalOption, count);
}

/**
 * Answer every pending choice; divisions decline, modals take `modalOption`,
 * counts declare `count`, and yes/no choices take `answer`.
 */
export function drainChoices(
  game: Spec,
  answer: "yes" | "no" = "no",
  modalOption = 0,
  count = 0,
): void {
  let guard = 0;
  while (game.state.pendingChoices.length > 0 && guard < 12) {
    guard += 1;
    const choice = game.state.pendingChoices[0];
    if (choice.kind === "ordering" && choice.purpose === "oblivion") {
      game.resolveOblivionOrder();
      continue;
    }
    if (choice.kind === "modal" && choice.triggerOrder) {
      game.resolveTriggerOrder();
      continue;
    }
    if (choice.kind === "target") {
      if (choice.triggerTarget) {
        game.resolveTriggerTargets();
        continue;
      }
      if (choice.discard) {
        const candidate = [...choice.candidates].sort((a, b) => {
          const left = game.state.definitions[game.state.cards[a].definitionId];
          const right = game.state.definitions[game.state.cards[b].definitionId];
          const leftCost = left.cardType === "contender" ? 0 : left.cost.total;
          const rightCost = right.cardType === "contender" ? 0 : right.cost.total;
          return leftCost - rightCost || a.localeCompare(b);
        })[0];
        if (!candidate) throw new Error("Discard choice has no candidate");
        game.run({
          type: "resolveChoice",
          playerId: choice.playerId,
          choiceId: choice.id,
          optionId: candidate,
        });
        continue;
      }
      // Target picks need an explicit candidate; resolveTargetChoice handles
      // them, so stop draining here.
      break;
    }
    if (choice.kind === "division") {
      game.resolveDivision({});
      continue;
    }
    if (choice.kind === "count") {
      game.run({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: String(count),
      });
      continue;
    }
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId:
        choice.kind === "modal"
          ? choice.triggerMode &&
            !choice.options.some((option) => option.id === String(modalOption))
            ? choice.options[0].id
            : String(modalOption)
          : answer,
    });
  }
}

/**
 * Answer the oldest pending target choice (rule 113.6 chosen at resolution
 * time) with the candidate card.
 */
export function resolveTargetChoice(
  sweep: Sweep,
  candidate: Parameters<AcPlayerDriver["attach"]>[0],
): void {
  const choice = sweep.game.state.pendingChoices.find((entry) => entry.kind === "target");
  if (!choice || choice.kind !== "target") throw new Error("No pending target choice");
  const candidateId = isRuntimeCard(candidate)
    ? candidate.instanceId
    : sweep.game.instances(candidate)[0]?.instanceId;
  if (!candidateId || !choice.candidates.includes(candidateId)) {
    throw new Error("Candidate is not a legal target choice");
  }
  sweep.game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: candidateId,
  });
}

/** Answer the oldest pending modal choice with the option at `optionIndex`. */
export function resolveModal(sweep: Sweep, optionIndex: number): void {
  const choice = sweep.game.state.pendingChoices[0];
  if (!choice || choice.kind !== "modal") throw new Error("No pending modal choice");
  sweep.game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: String(optionIndex),
  });
}

/** Play a card from P1's hand through its response window. */
export function playFromP1(
  sweep: Sweep,
  definition: SweepCard,
  options: {
    target?: Parameters<AcPlayerDriver["play"]>[1];
    extraTargets?: readonly NonNullable<Parameters<AcPlayerDriver["play"]>[1]>[];
    answer?: "yes" | "no";
    modal?: number;
    count?: number;
    alternateSacrifice?: readonly NonNullable<Parameters<AcPlayerDriver["play"]>[1]>[];
  } = {},
): ReturnType<AcPlayerDriver["play"]> {
  const played = sweep.p1.play(
    definition,
    options.target,
    undefined,
    options.extraTargets,
    options.alternateSacrifice,
  );
  resolvePlay(sweep, options.answer ?? "no", options.modal ?? 0, options.count ?? 0);
  return played;
}

/** Hand the active turn to P2 and play a card from its stacked hand. */
export function playFromP2(
  sweep: Sweep,
  definition: SweepCard,
  target?: Parameters<AcPlayerDriver["play"]>[1],
): ReturnType<AcPlayerDriver["play"]> {
  const { p1, p2 } = sweep;
  p1.endTurn();
  p2.pass();
  const played = p2.play(definition, target);
  p1.pass();
  resolvePlay(sweep, "no");
  p2.endTurn();
  p1.pass();
  return played;
}

/** Read the effects carried by a definition (actions carry top-level effects). */
export function effectsOf(definition: SweepCard): readonly AcEffect[] {
  if (definition.cardType === "action") return definition.effects ?? [];
  return parsedAbilities(definition).flatMap((ability) =>
    "effects" in ability ? (ability.effects ?? []) : [],
  );
}

export type CardSelector = Extract<import("@tcg/alpha-clash-types").AcTarget, { type: "card" }>;

/**
 * The chosen card selector of the definition's first non-optional Enter
 * trigger, declared before that trigger resolves (603.3d). Null when the
 * trigger has no required card target.
 */
export function enterPlayTargetRequirement(definition: SweepCard): CardSelector | null {
  function firstRequiredTarget(effects: readonly AcEffect[]): CardSelector | null {
    for (const effect of effects) {
      if (effect.type === "effectGroup") {
        const target = firstRequiredTarget(effect.effects);
        if (target) return target;
      }
      if ("target" in effect && effect.target?.type === "card" && effect.target.chosen)
        return effect.target;
    }
    return null;
  }
  for (const ability of parsedAbilities(definition)) {
    if (ability.kind !== "triggered") continue;
    if (ability.trigger.event !== "enterPlay" || ability.optional) continue;
    const target = firstRequiredTarget(ability.effects ?? []);
    if (target) return target;
  }
  return null;
}

/** Can the Clash card itself satisfy this selector? */
export function selectorAllowsSelf(definition: AcClashCard, selector: CardSelector): boolean {
  if (selector.excludeSelf) return false;
  if (!(selector.cardTypes ?? []).includes("clash")) return false;
  if (selector.subtypes) return false;
  const affiliations = selector.affiliations;
  if (affiliations && affiliations.length > 0 && !matchesAffiliation(definition, affiliations)) {
    return false;
  }
  return true;
}

/** The quietest catalog card that satisfies this selector (never the card under test). */
export function probeForRequirement(
  selector: CardSelector,
  excludeNames: ReadonlySet<string>,
): SweepCard | undefined {
  const wantedTypes = selector.cardTypes ?? [];
  const candidates = PLAYABLE_CARDS.filter((candidate) => {
    if (excludeNames.has(getCard(candidate.id).name)) return false;
    if (candidate.cardType === "accessory" && candidate.subtype === "trap") return false;
    // A card picked up from Oblivion never enters play. The catalog need not
    // retain a behavior-free Weapon solely to make that fixture possible.
    if (!selector.zones?.includes("oblivion")) {
      if (parsedAbilities(candidate).length > 0) return false;
      if (keywordsOf(candidate).length > 0) return false;
    }
    if (!wantedTypes.includes(candidate.cardType)) return false;
    if (selector.subtypes) {
      if (candidate.cardType !== "accessory" && candidate.cardType !== "action") return false;
      if (!selector.subtypes.includes(candidate.subtype)) return false;
    }
    if (selector.affiliations && selector.affiliations.length > 0) {
      if (!matchesAffiliation(candidate, selector.affiliations)) {
        return false;
      }
    }
    return true;
  }).sort((a, b) => a.cost.total - b.cost.total || (a.id < b.id ? -1 : 1));
  return candidates[0];
}

/**
 * Arrange a player's deck so the listed definitions sit on top, in order —
 * the arrangement a reveal/search scenario needs. Only reorders existing
 * deck instances; throws when a definition has no copy in the deck.
 */
export function setDeckTop(
  sweep: Sweep,
  playerId: "player-one" | "player-two",
  cards: readonly SweepCard[],
): void {
  const order = [...sweep.game.state.deckOrder[playerId]];
  const top: string[] = [];
  for (const card of cards) {
    const found = order.find(
      (cardId) => !top.includes(cardId) && sweep.game.state.cards[cardId].definitionId === card.id,
    );
    if (!found) throw new Error(`No copy of ${card.id} in ${playerId}'s deck to position`);
    top.push(found);
  }
  sweep.game.state.deckOrder[playerId] = [...top, ...order.filter((id) => !top.includes(id))];
}

/** The definitions of a player's top deck cards, top first. */
export function topDeckDefinitions(
  sweep: Sweep,
  playerId: "player-one" | "player-two",
  count: number,
): SweepCard[] {
  return sweep.game.state.deckOrder[playerId]
    .slice(0, count)
    .map((cardId) => getCard(sweep.game.state.cards[cardId].definitionId) as SweepCard);
}
