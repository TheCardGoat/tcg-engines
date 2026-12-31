import { matchesControllerRelation } from "./controller-relation.ts";
import { battlefieldVictoryScore } from "./battlefield-scoring.ts";
import { getGameplayCard, gameplayCards } from "@tcg/riftbound-cards/gameplay";
import type {
  Ability,
  ActivatedAbility,
  Cost,
  FlowCost,
  Condition,
  CardBehavior,
  GameplayCard,
  Keyword,
  MovementRestriction,
  TargetSpec,
  UnitFilter,
} from "@tcg/riftbound-types";
import type {
  ChainItem,
  CardIdentification,
  PendingPlay,
  CardInstance,
  GameState,
  Location,
  PlayerId,
  Source,
  TargetRef,
  TimedPlayAllowance,
  Zone,
} from "./types.ts";
export function concealsChampionSleeve(zone: Zone): boolean {
  return zone === "hand" || zone === "deck" || zone === "hidden";
}

/** Core 761. An exact name takes precedence over a substring; alternate printings share a name. */
export function identifyCardName(traits: CardIdentification): string | undefined {
  if (
    !traits ||
    typeof traits !== "object" ||
    (traits.name !== undefined && typeof traits.name !== "string") ||
    (traits.tag !== undefined && typeof traits.tag !== "string")
  )
    return undefined;
  const text = traits.name?.trim().replaceAll("’", "'").toLowerCase();
  const tag = traits.tag?.trim().toLowerCase();
  const names = new Set<string>();
  for (const card of gameplayCards) {
    if (
      card.token ||
      (text !== undefined && (!text || !card.name.toLowerCase().includes(text))) ||
      (traits.kind !== undefined && !hasCardKind(card, traits.kind)) ||
      (traits.domain !== undefined && !card.domains.includes(traits.domain)) ||
      (tag !== undefined && !card.tags.some((value) => value.toLowerCase() === tag)) ||
      (traits.energy !== undefined && card.cost.energy !== traits.energy) ||
      (traits.power !== undefined && card.cost.power !== traits.power) ||
      (traits.might !== undefined && card.might !== traits.might)
    )
      continue;
    if (text === card.name.toLowerCase()) return card.name;
    names.add(card.name);
  }
  return names.size === 1 ? [...names][0] : undefined;
}
const knownTags = [...new Set(gameplayCards.flatMap((card) => [...card.tags]))].sort();
export function tagChoices(behavior: CardBehavior): readonly string[] {
  return behavior.chooseTag?.options === "any" ? knownTags : (behavior.chooseTag?.options ?? []);
}
export const other = (player: PlayerId): PlayerId => (player === "p1" ? "p2" : "p1");
export const base = (player: PlayerId): Location => `${player}:base`;
export function hiddenCapacity(state: GameState, player: PlayerId, location: Location): number {
  const field = state.battlefields.find(
    (field) => field.id === location && field.controller === player,
  );
  if (!field) return 0;
  return (
    (getGameplayCard(field.cardId).behavior?.passive === "extraHidden" ? 2 : 1) +
    board(state, player).reduce(
      (total, source) =>
        total +
        (source.attachedTo || source.location !== location
          ? 0
          : rulesTextInstances(state, source).reduce(
              (sum, text) => sum + (text.behavior.additionalHiddenHere ?? 0),
              0,
            )),
      0,
    )
  );
}

export function trashPlayOptions(
  state: GameState,
  player: PlayerId,
  card: CardInstance,
): { cost: FlowCost; banishAfter?: boolean }[] {
  if (card.zone !== "trash" || card.owner !== player || card.controller !== player) return [];
  const permission = definition(card).behavior?.trashPlay;
  return [
    ...(definition(card).behavior?.flow ?? []).map((cost) => ({ cost, banishAfter: true })),
    ...(card.grantedFlow ?? []).map((cost) => ({ cost, banishAfter: true })),
    ...(permission &&
    conditionMet(state, permission.condition, player, card, undefined, undefined, card.id)
      ? [permission]
      : []),
    ...(board(state, player).some(
      (source) =>
        !source.attachedTo &&
        rulesTextInstances(state, source).some((text) => text.behavior.allowTrashPlay),
    )
      ? [{ cost: definition(card).cost }]
      : []),
  ];
}
export function trashPlayCost(
  state: GameState,
  player: PlayerId,
  card: CardInstance,
  option = 0,
): Cost | undefined {
  return trashPlayOptions(state, player, card)[option]?.cost;
}
/** Variable activation discounts are fixed during cost determination, before any payment. */
export function activatedEnergyDiscount(
  state: GameState,
  ability: ActivatedAbility,
  targets: readonly (readonly TargetRef[])[],
  player: PlayerId,
  source: Source,
): number {
  const discount = ability.energyDiscount;
  if (!discount) return 0;
  if ("condition" in discount) {
    const card = state.cards[source.id];
    const current = card?.version === source.version ? card : undefined;
    return conditionMet(state, discount.condition, player, current, current?.location)
      ? discount.amount
      : 0;
  }
  if ("count" in discount) return candidates(state, discount.count, player, source).length;
  const ref = targets[discount.targetMight]?.[0];
  const card = ref && state.cards[ref.id];
  return card?.zone === "board" && card.version === ref?.version ? might(state, card) : 0;
}
export function activationChoiceDiscount(
  state: GameState,
  card: CardInstance,
  ability: ActivatedAbility,
): number {
  if (ability.keyword !== "empower" || !hasCardKind(definition(card), "unit")) return 0;
  const field = state.battlefields.find(
    (field) => field.id === card.location && field.controller === card.controller,
  );
  return field ? (getGameplayCard(field.cardId).behavior?.empowerHereChoiceDiscount ?? 0) : 0;
}
export function empowermentCount(card: CardInstance): number {
  return card.empowered ? (card.empowermentCount ?? 1) : 0;
}
export function maximumEmpowerments(state: GameState, card: CardInstance): number {
  return Math.max(
    1,
    ...rulesTextInstances(state, card).map((text) => text.behavior.maximumEmpowerments ?? 1),
  );
}
export function definition(card: CardInstance): GameplayCard {
  const original = getGameplayCard(card.cardId);
  const copied = card.copiedCard
    ? { ...getGameplayCard(card.copiedCard.cardId), token: original.token }
    : original;
  const animation = card.zone === "board" ? card.unitGearEffects?.at(-1) : undefined;
  return animation
    ? { ...copied, kind: "unit", kinds: ["unit", "gear"], might: animation.might }
    : copied;
}
/** Type checks are membership checks; a Unit Gear satisfies both. */
export function hasCardKind(card: Pick<GameplayCard, "kind" | "kinds">, kind: string): boolean {
  return card.kind === kind || !!card.kinds?.some((type) => type === kind);
}
/** Linked naming choices are not copied with another text instance. */
export function spellNameForbidden(state: GameState, controller: PlayerId, name: string): boolean {
  return board(state, other(controller)).some(
    (source) =>
      !source.attachedTo &&
      state.battlefields.some((field) => field.id === source.location) &&
      rulesTextInstances(state, source).some(
        (text) =>
          text.behavior.forbidNamedEnemySpellAtBattlefield &&
          source.namedSpells?.[text.id ?? "native"] === name,
      ),
  );
}
export function canBeKilled(state: GameState, card: CardInstance): boolean {
  return !rulesTextInstances(state, card).some((text) => text.behavior.cannotBeKilled);
}

/** Eligibility shared by lethal damage previews and actual death resolution. */
export function nativeDeathReplacementApplies(
  state: GameState,
  card: CardInstance,
  source: CardInstance,
  replacement: NonNullable<CardBehavior["deathReplacement"]>,
  textId?: string,
): boolean {
  if (source.controller !== card.controller) return false;
  switch (replacement.type) {
    case "sacrificeSelf":
      return true;
    case "sacrificeUnitRecall":
      return (
        source.id === card.id &&
        !source.usedAbilities?.includes(`deathReplacement:${textId ?? "native"}`)
      );
    case "buffRecall":
      return source.ready && !!card.buff;
    case "smallerHereRecall":
      return (
        source.id !== card.id &&
        !!source.location &&
        source.location === card.location &&
        might(state, card) < might(state, source)
      );
  }
}
/** A timed permission is not tied to the cards that were in hand when it was granted. */
export function canPlayBanished(state: GameState, player: PlayerId, card: CardInstance): boolean {
  return card.zone === "banished" && card.banishedPlayPermission?.player === player;
}
export function matchingPlayAllowances(
  state: GameState,
  player: PlayerId,
  card: CardInstance,
): TimedPlayAllowance[] {
  if (card.zone !== "hand" || card.controller !== player) return [];
  const def = definition(card);
  return (state.players[player].playAllowances ?? []).filter(
    (allowance) =>
      allowance.turn === state.turn &&
      hasCardKind(def, allowance.kind) &&
      (allowance.maxEnergy === undefined || def.cost.energy <= allowance.maxEnergy),
  );
}
export function optionalPlayDiscountChoices(
  state: GameState,
  player: PlayerId,
  card: CardInstance,
) {
  return board(state, player).flatMap((source) =>
    source.attachedTo
      ? []
      : rulesTextInstances(state, source).flatMap((text) => {
          const discount = text.behavior.optionalPlayDiscount;
          const ability = `playDiscount:${text.id ?? "native"}`;
          return discount &&
            hasCardKind(definition(card), discount.kind) &&
            conditionMet(state, discount.condition, player, source) &&
            (discount.oncePerTurn === false || !source.usedAbilities?.includes(ability)) &&
            (!discount.exhaust || source.ready) &&
            (discount.exhaustUnits === undefined ||
              units(state, player).filter((unit) => unit.ready).length >= discount.exhaustUnits)
            ? [{ id: `${source.id}:${source.version}:${ability}`, source, ability, discount }]
            : [];
        }),
  );
}
/** Live, unattached discount sources controlled by the player paying the cost. */
export function optionalCostDiscounts(state: GameState, player: PlayerId): number {
  return board(state, player).reduce(
    (sum, card) => sum + passiveCount(state, card, "optionalCostDiscount"),
    0,
  );
}
/** Each chosen source applies once to the spell, regardless of repeated target occurrences. */
export function chosenSpellDiscounts(
  state: GameState,
  player: PlayerId,
  targets: readonly (readonly string[])[],
): number {
  return [...new Set(targets.flat())].reduce((total, id) => {
    const card = state.cards[id];
    return (
      total +
      (card?.zone === "board" && card.controller === player
        ? passiveCount(state, card, "chosenSpellDiscount")
        : 0)
    );
  }, 0);
}
export function nonHandAccelerate(state: GameState, player: PlayerId): boolean {
  return board(state, player).some(
    (source) => !source.attachedTo && definition(source).behavior?.passive === "nonHandAccelerate",
  );
}
export function nextUnitAccelerate(state: GameState, player: PlayerId): boolean {
  return (state.players[player].nextUnitPlays ?? []).some((benefit) => benefit.accelerate);
}
// Core 820. Grant one optional Repeat per applicable rules-text instance.
export function withUnitedRepeat<T extends Ability>(
  state: GameState,
  player: PlayerId,
  ability: T,
): T {
  if (!state.showdown?.united?.includes(player) || !inShowdown(state)) return ability;
  const grants = board(state, player).flatMap((source) =>
    source.attachedTo
      ? []
      : rulesTextInstances(state, source).flatMap(({ behavior }) =>
          behavior.unitedRepeat ? [behavior.unitedRepeat] : [],
        ),
  );
  return grants.length ? { ...ability, repeat: [...(ability.repeat ?? []), ...grants] } : ability;
}

/** Grants active while a card is being played use its saved origin, not its temporary chain zone. */
export function playAbility(state: GameState, card: CardInstance): CardBehavior | undefined {
  const def = definition(card);
  if (!def.behavior) return;
  const behavior =
    def.kind === "spell" ? withUnitedRepeat(state, card.controller, def.behavior) : def.behavior;
  const count = def.kind === "spell" ? (state.players[card.controller].nextSpellRepeat ?? 0) : 0;
  const grantedRepeat =
    def.kind === "spell"
      ? board(state, card.controller).flatMap((source) =>
          source.attachedTo
            ? []
            : rulesTextInstances(state, source).flatMap(({ behavior }) => {
                const grant = behavior.grantSpellRepeat;
                return grant && conditionMet(state, grant.condition, card.controller, source)
                  ? [grant.repeat]
                  : [];
              }),
        )
      : [];
  const reaction =
    def.kind === "spell" &&
    board(state, card.controller).some(
      (source) =>
        !source.attachedTo &&
        rulesTextInstances(state, source).some(
          ({ behavior }) =>
            behavior.grantSpellReaction &&
            conditionMet(state, behavior.grantSpellReaction.condition, card.controller, source),
        ),
    );
  const action =
    def.kind === "gear" &&
    board(state, card.controller).some(
      (source) =>
        !source.attachedTo &&
        rulesTextInstances(state, source).some(({ behavior }) => {
          const grant = behavior.grantGearAction;
          return (
            grant &&
            keyword(state, card, grant.keyword) > 0 &&
            conditionMet(state, grant.condition, card.controller, source)
          );
        }),
    );
  const pending = state.pendingPlays?.find((pending) => pending.card === card.id);
  const origin = pending?.original ?? card;
  const accelerate =
    def.kind === "unit" &&
    (pending !== undefined || card.zone !== "board") &&
    ((origin.zone !== "hand" && nonHandAccelerate(state, card.controller)) ||
      nextUnitAccelerate(state, card.controller));
  if (!count && !grantedRepeat.length && !accelerate && !reaction && !action) return behavior;
  return {
    ...behavior,
    ...(action && behavior.timing !== "reaction" ? { timing: "action" as const } : {}),
    ...(reaction ? { timing: "reaction" as const } : {}),
    ...(accelerate ? { keywords: { ...behavior.keywords, accelerate: 1 } } : {}),
    ...(count || grantedRepeat.length
      ? {
          repeat: [
            ...(behavior.repeat ?? []),
            ...Array.from({ length: count }, () => ({ cost: def.cost })),
            ...grantedRepeat,
          ],
        }
      : {}),
  };
}
export const victoryScore = (state: GameState): number =>
  battlefieldVictoryScore(8, state.battlefields);
export function sourceLocation(state: GameState, source: Source): Location | undefined {
  if (!source.live) return source.location;
  const card = state.cards[source.id];
  return card?.zone === "board" && card.version === source.version ? card.location : undefined;
}
interface RulesTextInstance {
  id?: string;
  behavior: CardBehavior;
  grantedBy?: TargetRef;
  timestamp?: number;
}
interface QueryIndex {
  baseMight?: Map<CardInstance, { value: number; reductions: PassiveMightReduction[] }>;
  rulesText?: Map<CardInstance, RulesTextInstance[]>;
  board?: CardInstance[];
  attachments?: Map<string, CardInstance[]>;
}
// Reuse scans only during one synchronous, read-only attribute calculation.
// Reducer mutations happen outside this scope. Never retain an index between
// calls, even when the same mutable GameState object is used again.
const queryIndexes = new WeakMap<GameState, QueryIndex>();
export function withQueryIndex<T>(state: GameState, read: () => T): T {
  if (queryIndexes.has(state)) return read();
  queryIndexes.set(state, {});
  try {
    return read();
  } finally {
    queryIndexes.delete(state);
  }
}
export function board(state: GameState, player?: PlayerId): CardInstance[] {
  const index = queryIndexes.get(state);
  const cards =
    index?.board ??
    Object.values(state.cards).filter((card) => card.zone === "board" || card.zone === "legend");
  if (index) index.board = cards;
  return player ? cards.filter((card) => card.controller === player) : cards.slice();
}
/** Attached cards retain their own controller, readiness and board incarnation. */
export function attachments(state: GameState, unit: CardInstance): CardInstance[] {
  if (unit.zone !== "board") return [];
  const index = queryIndexes.get(state);
  if (index) {
    if (!index.attachments) {
      index.attachments = new Map();
      for (const card of board(state)) {
        if (card.zone !== "board" || !card.attachedTo) continue;
        const attached = index.attachments.get(card.attachedTo.id) ?? [];
        attached.push(card);
        index.attachments.set(card.attachedTo.id, attached);
      }
    }
    return (index.attachments.get(unit.id) ?? []).filter(
      (card) => card.attachedTo?.version === unit.version,
    );
  }
  return Object.values(state.cards).filter(
    (card) =>
      card.zone === "board" &&
      card.attachedTo?.id === unit.id &&
      card.attachedTo.version === unit.version,
  );
}
/** Each appended copy is independent; temporary grants and other Equipment are not copied. */
export function rulesTextInstances(state: GameState, card: CardInstance): RulesTextInstance[] {
  const index = queryIndexes.get(state);
  if (!index) return collectRulesTextInstances(state, card);
  index.rulesText ??= new Map();
  let text = index.rulesText.get(card);
  if (!text) {
    text = collectRulesTextInstances(state, card);
    index.rulesText.set(card, text);
  }
  return text.slice();
}
function collectRulesTextInstances(state: GameState, card: CardInstance): RulesTextInstance[] {
  const def = definition(card);
  const native = def.behavior;
  const printed = native
    ? [
        {
          behavior: native,
          id: card.copiedCard ? `unitCopy:${card.copiedCard.instance}` : undefined,
          timestamp: card.copiedCard?.instance ?? card.abilityTimestamp,
        },
      ]
    : [];
  if (card.zone !== "board" || card.attachedTo) return printed;
  return [
    ...printed,
    ...attachments(state, card).flatMap((gear) => {
      const copy = gear.copiedText;
      const behavior = copy && getGameplayCard(copy.cardId).behavior;
      return copy && behavior
        ? [
            {
              id: `copy:${gear.id}:${gear.version}:${copy.instance}`,
              behavior,
              grantedBy: { id: gear.id, version: gear.version },
              timestamp: copy.instance,
            },
          ]
        : [];
    }),
  ];
}
export function passiveCount(
  state: GameState,
  card: CardInstance,
  passive: NonNullable<CardBehavior["passive"]>,
): number {
  // Svellsongur copies only its current host's printed text. A missing native passive
  // therefore cannot be supplied by a copy; avoid a board scan on this common path.
  if (card.attachedTo || definition(card).behavior?.passive !== passive) return 0;
  return rulesTextInstances(state, card).filter((text) => text.behavior.passive === passive).length;
}
/** Effect Text adds tags only to the current top-most unit. Printed tags remain present. */
export function tags(state: GameState, card: CardInstance): readonly string[] {
  const printed = definition(card).tags;
  if (card.zone !== "board" || card.attachedTo) return printed;
  const added = [
    ...(card.addedTags ?? []),
    ...attachments(state, card).flatMap(
      (gear) => definition(gear).behavior?.attachment?.tags ?? [],
    ),
  ];
  return added.length ? [...new Set([...printed, ...added])] : printed;
}
/** Bonuses are applied once to a Deal action's pool, or once per nonsplit recipient. */
export function effectDamageBonus(
  state: GameState,
  player: PlayerId,
  location?: Location,
  spellBonus = 0,
  source?: Source,
): number {
  const field = state.battlefields.find((field) => field.id === location);
  const liveSource = source && state.cards[source.id];
  const sourceDefinition =
    source &&
    (liveSource?.version === source.version
      ? definition(liveSource)
      : getGameplayCard(source.cardId));
  const gearBonus =
    sourceDefinition && hasCardKind(sourceDefinition, "gear")
      ? board(state, player)
          .filter((card) => !card.attachedTo)
          .reduce(
            (sum, card) =>
              sum +
              rulesTextInstances(state, card).reduce(
                (n, text) => n + (text.behavior.friendlyGearAbilityBonusDamage ?? 0),
                0,
              ),
            0,
          )
      : 0;
  return (
    gearBonus +
    board(state, player).reduce((sum, card) => sum + passiveCount(state, card, "bonusDamage"), 0) +
    board(state, player)
      .filter((card) => !card.attachedTo)
      .reduce(
        (total, unit) =>
          total +
          attachments(state, unit).reduce(
            (sum, gear) => sum + (definition(gear).behavior?.attachment?.bonusDamage ?? 0),
            0,
          ),
        0,
      ) +
    spellBonus +
    (field && getGameplayCard(field.cardId).behavior?.passive === "voidGate" ? 1 : 0)
  );
}
function targetInstructionActive(
  state: GameState,
  spec: TargetSpec,
  player: PlayerId,
  source: Source,
  selected?: readonly (readonly string[])[],
): boolean {
  if (spec.ifTargetEquipped !== undefined && selected) {
    const id = selected[spec.ifTargetEquipped]?.[0];
    const unit = id && state.cards[id];
    if (!unit || !attachments(state, unit).some((gear) => tags(state, gear).includes("Equipment")))
      return false;
  }
  if (spec.activeIf && typeof spec.activeIf === "object" && "showedOff" in spec.activeIf)
    return !!source.shownOff?.[spec.activeIf.showedOff]?.length;
  return conditionMet(
    state,
    spec.activeIf,
    player,
    state.cards[source.id],
    sourceLocation(state, source),
  );
}
export function targetMinimum(
  state: GameState,
  spec: TargetSpec,
  player: PlayerId,
  source: Source,
  selected?: readonly (readonly string[])[],
): number {
  return targetInstructionActive(state, spec, player, source, selected) ? (spec.min ?? 1) : 0;
}
export function targetMaximum(
  state: GameState,
  spec: TargetSpec,
  player: PlayerId,
  source: Source,
  finalizedBonus?: number,
  selected: readonly (readonly string[])[] = [],
): number {
  if (!targetInstructionActive(state, spec, player, source, selected)) return 0;
  if (spec.max === "any") return Object.keys(state.cards).length;
  if (typeof spec.max !== "object") return spec.max ?? 1;
  if ("unitDamage" in spec.max) {
    const id = selected[spec.max.unitDamage]?.[0];
    const unit = id && state.cards[id];
    return unit && unit.zone === "board" && definition(unit).kind === "unit"
      ? might(state, unit)
      : 0;
  }
  const spellBonus =
    finalizedBonus ??
    (getGameplayCard(source.cardId).kind === "spell"
      ? (state.players[player].nextSpellDamage ?? 0)
      : 0);
  return spec.max.splitDamage > 0
    ? spec.max.splitDamage +
        effectDamageBonus(
          state,
          player,
          spec.here ? sourceLocation(state, source) : undefined,
          spellBonus,
          source,
        )
    : 0;
}
export function units(state: GameState, player?: PlayerId, location?: Location): CardInstance[] {
  return board(state, player).filter(
    (card) => definition(card).kind === "unit" && (!location || card.location === location),
  );
}
function combatRole(state: GameState, card: CardInstance) {
  const combat = state.showdown;
  if (!combat?.combat || card.zone !== "board") return undefined;
  const key = `${card.id}:${card.version}`;
  if (combat.combatRoles) return combat.combatRoles[key];
  // Older saves record designation history. Preview states infer roles from their proposed layout.
  if (card.location !== combat.location || !hasCardKind(definition(card), "unit")) return undefined;
  const role = card.controller === combat.attacker ? "attack" : "defend";
  return !combat.designated || combat.designated[role].includes(key) ? role : undefined;
}

function inCombat(state: GameState, card: CardInstance) {
  return card.location === state.showdown?.location && combatRole(state, card) !== undefined;
}

export function inShowdown(state: GameState): boolean {
  return !!state.showdown && !state.showdown.closed;
}
export function availableEnergy(
  state: GameState,
  player: PlayerId,
  purpose?: "spell" | "gear",
): number {
  const p = state.players[player];
  return (
    p.energy +
    (purpose === "spell" ? p.spellEnergy : 0) +
    (inShowdown(state) ? (p.showdownEnergy ?? 0) : 0)
  );
}
export function warded(state: GameState, player: PlayerId): boolean {
  return units(state, other(player)).some(
    (card) =>
      definition(card).behavior?.passive === "warden" &&
      state.battlefields.some((field) => field.id === card.location),
  );
}
export function damageImmune(state: GameState, card: CardInstance): boolean {
  return (
    (definition(card).behavior?.passive === "movedTwiceImmune" && (card.movesThisTurn ?? 0) >= 2) ||
    rulesTextInstances(state, card).some(
      (text) =>
        text.behavior.damageImmunity !== undefined &&
        conditionMet(state, text.behavior.damageImmunity, card.controller, card, card.location),
    )
  );
}
/** Each selected occurrence spends one counter, including repeated IDs for a multi-buffed unit. */
export function canSpendBuffs(state: GameState, player: PlayerId, ids: readonly string[]): boolean {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].every(([id, count]) => {
    const card = state.cards[id];
    return card?.zone === "board" && card.controller === player && card.buff >= count;
  });
}
function unitAuraApplies(
  state: GameState,
  source: CardInstance,
  card: CardInstance,
  aura: CardBehavior["unitAura"],
): boolean {
  return (
    !!aura &&
    !source.attachedTo &&
    card.zone === "board" &&
    definition(card).kind === "unit" &&
    source.controller === card.controller &&
    (aura.empowered === undefined || !!card.empowered === aura.empowered) &&
    (aura.token === undefined || definition(card).token === aura.token) &&
    (!aura.other || source.id !== card.id) &&
    (!aura.here || source.location === card.location) &&
    (!aura.battlefield || state.battlefields.some((field) => field.id === source.location))
  );
}
function baseKeyword(
  state: GameState,
  card: CardInstance,
  name: Keyword,
  includeInactive = false,
): number {
  const def = definition(card);
  const texts = rulesTextInstances(state, card);
  const printed =
    card.attachedTo && !includeInactive
      ? 0
      : ((name === "accelerate" ? playAbility(state, card) : def.behavior)?.keywords?.[name] ?? 0) +
        (name === "repeat" ? (playAbility(state, card)?.repeat?.length ?? 0) : 0) +
        (name === "flow" ? (def.behavior?.flow?.length ?? 0) : 0);
  const copied = texts
    .filter((text) => text.grantedBy)
    .reduce(
      (sum, text) =>
        sum +
        (text.behavior.keywords?.[name] ?? 0) +
        (name === "repeat" ? (text.behavior.repeat?.length ?? 0) : 0),
      0,
    );
  const granted =
    (card.granted[name] ?? 0) +
    (name === "flow" ? (card.grantedFlow?.length ?? 0) : 0) +
    (card.persistentGranted?.[name] ?? 0) +
    (card.combatGranted?.[name] ?? 0);
  const field = state.battlefields.find((field) => field.id === card.location);
  const fieldAbility = field && getGameplayCard(field.cardId).behavior?.passive;
  let value =
    printed + copied + granted + (name === "ganking" && fieldAbility === "hillock" ? 1 : 0);
  if (card.zone === "board")
    for (const text of texts)
      for (const bonus of text.behavior.conditionalKeywords ?? [])
        if (
          bonus.keywords[name] &&
          conditionMet(state, bonus.condition, card.controller, card, card.location)
        )
          value += bonus.keywords[name] ?? 0;
  if (
    name === "quickDraw" &&
    tags(state, card).includes("Equipment") &&
    board(state, card.controller).some(
      (ally) => !ally.attachedTo && definition(ally).behavior?.passive === "equipmentQuickDraw",
    )
  )
    value = Math.max(1, value);
  if (card.zone === "board" && hasCardKind(def, "gear"))
    for (const ally of board(state, card.controller))
      if (!ally.attachedTo)
        for (const text of rulesTextInstances(state, ally))
          value += text.behavior.friendlyGearKeywords?.[name] ?? 0;
  for (const gear of attachments(state, card)) {
    value += definition(gear).behavior?.attachment?.keywords?.[name] ?? 0;
    if (tags(state, gear).includes("Equipment"))
      for (const source of board(state, gear.controller))
        if (!source.attachedTo)
          for (const text of rulesTextInstances(state, source))
            value += text.behavior.equipmentKeywords?.[name] ?? 0;
  }
  if (card.zone !== "board" || def.kind !== "unit") return value;
  if (
    name === "shield" &&
    fieldAbility === "temporaryHereShield" &&
    keyword(state, card, "temporary") > 0
  )
    value++;
  if (card.empowered)
    for (const text of texts) {
      value += text.behavior.empoweredBonus?.keywords?.[name] ?? 0;
      const bonus = text.behavior.empowermentKeywords;
      if (bonus && empowermentCount(card) >= bonus.minimum) value += bonus.keywords[name] ?? 0;
    }
  for (const text of texts)
    for (const bonus of text.behavior.xpBonuses ?? [])
      if ((state.players[card.controller].xp ?? 0) >= bonus.minimum)
        value += bonus.keywords?.[name] ?? 0;
  if (name === "assault" && def.behavior?.passive === "gearAssault")
    value +=
      board(state, card.controller).filter((gear) => hasCardKind(definition(gear), "gear")).length *
      passiveCount(state, card, "gearAssault");
  if (name === "assault" && def.behavior?.passive === "enemyHereAssault" && card.location)
    value +=
      units(state, other(card.controller), card.location).length *
      passiveCount(state, card, "enemyHereAssault");
  if (
    def.behavior?.passive === "discardAssaultGanking" &&
    (state.players[card.controller].discardedThisTurn ?? 0) > 0 &&
    (name === "assault" || name === "ganking")
  )
    value += passiveCount(state, card, "discardAssaultGanking");
  if (
    name === "ganking" &&
    def.behavior?.passive === "spentTwoPower" &&
    (state.players[card.controller].powerSpentThisTurn ?? 0) >= 2
  )
    value += passiveCount(state, card, "spentTwoPower");
  if (
    name === "ganking" &&
    def.behavior?.passive === "gainedXpMightGanking" &&
    (state.players[card.controller].xpGainedThisTurn ?? 0) > 0
  )
    value += passiveCount(state, card, "gainedXpMightGanking");
  if (name === "ganking" && card.buff && def.behavior?.passive === "buffGanking")
    value += passiveCount(state, card, "buffGanking");
  for (const ally of board(state, card.controller)) {
    for (const text of rulesTextInstances(state, ally)) {
      if (unitAuraApplies(state, ally, card, text.behavior.unitAura))
        value += text.behavior.unitAura?.keywords?.[name] ?? 0;
      const namedAura = !ally.attachedTo && text.behavior.namedKeywords;
      if (namedAura && def.name === namedAura.name) value += namedAura.keywords[name] ?? 0;
      const aura = !ally.attachedTo && text.behavior.taggedKeywords;
      if (aura && aura.keywords[name] && tags(state, card).includes(aura.tag))
        value += aura.keywords[name] ?? 0;
      const passive = text.behavior.passive;
      if (!ally.attachedTo && passive === "friendlyDeflect" && name === "deflect") value++;
      if (!text.grantedBy && ally.location === card.location && definition(ally).kind === "unit")
        for (const gear of attachments(state, ally))
          value += definition(gear).behavior?.attachment?.friendlyHereKeywords?.[name] ?? 0;
      if (ally.id === card.id) continue;
      if (passive === "friendlyVision" && name === "vision") value++;
      if (ally.location === card.location) {
        if (passive === "friendlyHereAssault" && name === "assault") value++;
        if (passive === "friendlyHereShield" && name === "shield") value++;
      }
    }
  }
  // Exclude conditional Mighty Shield here; re-evaluate it after arithmetic below.
  if (name === "assault" && card.assaultFromShield)
    value += card.assaultFromShield * baseKeyword(state, card, "shield");
  return value;
}
function mightyKeywords(state: GameState, card: CardInstance): boolean {
  return (
    card.zone === "board" &&
    definition(card).behavior?.passive === "mightyKeywords" &&
    baseMight(state, card) >= 5
  );
}
export function keyword(
  state: GameState,
  card: CardInstance,
  name: Keyword,
  includeInactive = false,
): number {
  return withQueryIndex(state, () => calculateKeyword(state, card, name, includeInactive));
}
function calculateKeyword(
  state: GameState,
  card: CardInstance,
  name: Keyword,
  includeInactive: boolean,
): number {
  if (name === "empower" && (!card.attachedTo || includeInactive))
    return rulesTextInstances(state, card).reduce(
      (sum, text) =>
        sum +
        (text.behavior.activated ?? []).filter((ability) => ability.keyword === "empower").length,
      0,
    );
  const value =
    baseKeyword(state, card, name, includeInactive) +
    ((["deflect", "ganking", "shield"].includes(name) ||
      (name === "assault" && !!card.assaultFromShield)) &&
    mightyKeywords(state, card)
      ? passiveCount(state, card, "mightyKeywords") *
        (["deflect", "ganking", "shield"].includes(name)
          ? 1
          : name === "assault"
            ? (card.assaultFromShield ?? 0)
            : 0)
      : 0);
  // "If they didn't already" depends on every other keyword grant, not board insertion order.
  if (
    name === "deflect" &&
    value === 0 &&
    card.buff &&
    card.zone === "board" &&
    definition(card).kind === "unit" &&
    board(state, card.controller).some(
      (ally) => !ally.attachedTo && definition(ally).behavior?.passive === "buffDeflect",
    )
  )
    return 1;
  return value;
}
/** Might as referenced by spells, abilities and combat damage (Core 143.2.c). */
export function might(state: GameState, card: CardInstance): number {
  return Math.max(0, effectiveMight(state, card));
}
/** Might contributed to combat damage; restrictions do not change a unit's actual Might. */
export function combatDamageContribution(state: GameState, card: CardInstance): number {
  const suppressed = units(state, other(card.controller), card.location).some(
    (enemy) =>
      enemy.location === card.location &&
      !enemy.attachedTo &&
      rulesTextInstances(state, enemy).some(
        (text) => text.behavior.suppressWeakerEnemyCombatDamage,
      ) &&
      might(state, card) < might(state, enemy),
  );
  const restricted = rulesTextInstances(state, card).some(
    (text) =>
      text.behavior.combatDamageCondition &&
      !conditionMet(
        state,
        text.behavior.combatDamageCondition,
        card.controller,
        card,
        card.location,
      ),
  );
  return card.stunned ||
    definition(card).behavior?.passive === "noCombatDamage" ||
    suppressed ||
    restricted
    ? 0
    : might(state, card);
}
/** Arithmetic retains negative values; non-board references use printed Might. */
export function effectiveMight(state: GameState, card: CardInstance): number {
  return withQueryIndex(state, () => calculateEffectiveMight(state, card));
}
function calculateEffectiveMight(state: GameState, card: CardInstance): number {
  if (!hasCardKind(definition(card), "unit")) return 0;
  if (card.zone !== "board") return definition(card).might ?? 0;
  const value = baseMight(state, card);
  // Re-check the ability layer after arithmetic; Fiora's own Shield cannot
  // keep its condition true after the original source of Mighty disappears.
  const role = combatRole(state, card);
  return (
    value +
    (mightyKeywords(state, card) && role
      ? passiveCount(state, card, "mightyKeywords") *
        (role === "defend" ? 1 : (card.assaultFromShield ?? 0))
      : 0)
  );
}
export interface PassiveMightReduction {
  source: CardInstance;
  key: string;
  controller: PlayerId;
  amount: number;
}
/** Active negative effects, measured in the same arithmetic pass as their Might result. */
export function passiveMightReductions(
  state: GameState,
  card: CardInstance,
): PassiveMightReduction[] {
  return withQueryIndex(state, () => {
    const reductions: PassiveMightReduction[] = [];
    if (card.zone === "board") baseMight(state, card, reductions);
    return reductions;
  });
}
function baseMight(
  state: GameState,
  card: CardInstance,
  reductions?: PassiveMightReduction[],
): number {
  const index = queryIndexes.get(state);
  if (!index) return calculateBaseMight(state, card, reductions);
  // Board refresh reads both Might and its reduction events. Keep the arithmetic
  // together, and discard both results before any state mutation.
  const values = (index.baseMight ??= new Map<
    CardInstance,
    { value: number; reductions: PassiveMightReduction[] }
  >());
  let result = values.get(card);
  if (!result) {
    const recorded: PassiveMightReduction[] = [];
    const value = calculateBaseMight(state, card, recorded);
    result = { value, reductions: recorded };
    values.set(card, result);
  }
  if (reductions) reductions.push(...result.reductions.map((reduction) => ({ ...reduction })));
  return result.value;
}
function calculateBaseMight(
  state: GameState,
  card: CardInstance,
  reductions?: PassiveMightReduction[],
): number {
  const def = definition(card);
  const texts = rulesTextInstances(state, card);
  const animation = card.unitGearEffects?.at(-1);
  let value =
    card.baseMightThisTurn !== undefined &&
    (!animation || (card.baseMightSetAt ?? 0) > animation.timestamp)
      ? card.baseMightThisTurn
      : (def.might ?? 0);
  if (card.empowered)
    for (const text of texts)
      value +=
        (text.behavior.empoweredBonus?.might ?? 0) +
        (text.behavior.mightPerEmpowerment ?? 0) * empowermentCount(card);
  for (const text of texts)
    for (const bonus of text.behavior.xpBonuses ?? [])
      if ((state.players[card.controller].xp ?? 0) >= bonus.minimum) value += bonus.might ?? 0;
  for (const text of texts)
    for (const bonus of text.behavior.conditionalMight ?? [])
      if (conditionMet(state, bonus.condition, card.controller, card, card.location))
        value += bonus.amount;
  for (const text of texts)
    if (text.behavior.mightPerFriendlyTokenUnit)
      value +=
        text.behavior.mightPerFriendlyTokenUnit *
        units(state, card.controller).filter((unit) => definition(unit).token).length;
  for (const text of texts)
    if (text.behavior.mightPerOtherSameNameHere)
      value +=
        text.behavior.mightPerOtherSameNameHere *
        units(state, card.controller, card.location).filter(
          (unit) => unit.id !== card.id && definition(unit).name === def.name,
        ).length;
  for (const text of texts) {
    const bonus = text.behavior.mightPerUnit;
    if (bonus)
      value +=
        bonus.amount *
        units(state).filter((unit) => matches(state, unit, bonus.filter, card.controller, card))
          .length;
  }
  const passive = def.behavior?.passive;
  for (const gear of attachments(state, card)) {
    const multiplier = tags(state, gear).includes("Equipment")
      ? 2 ** passiveCount(state, card, "doubleEquipmentMightBonus")
      : 1;
    value += (definition(gear).mightBonus ?? 0) * multiplier;
    for (const bonus of definition(gear).behavior?.attachment?.conditionalMight ?? [])
      if (conditionMet(state, bonus.condition, card.controller, card, card.location))
        value += bonus.amount;
    if (gear.attachedTo?.turn === state.turn)
      value += definition(gear).behavior?.attachment?.attachedThisTurnMight ?? 0;
  }
  value += card.mightCounters ?? 0;
  value += card.buff * (1 + (state.players[card.controller].buffBonus ?? 0));
  if (
    passive === "otherFriendlyHereMight" &&
    card.location &&
    units(state, card.controller, card.location).some((ally) => ally.id !== card.id)
  )
    value += passiveCount(state, card, "otherFriendlyHereMight");

  if (passive === "friendlyGearMight")
    value +=
      board(state, card.controller).filter((gear) => hasCardKind(definition(gear), "gear")).length *
      passiveCount(state, card, "friendlyGearMight");
  if (passive === "spentTwoPower" && (state.players[card.controller].powerSpentThisTurn ?? 0) >= 2)
    value += 2 * passiveCount(state, card, "spentTwoPower");
  if (
    passive === "gainedXpMightGanking" &&
    (state.players[card.controller].xpGainedThisTurn ?? 0) > 0
  )
    value += passiveCount(state, card, "gainedXpMightGanking");
  if (passive === "pointsMight")
    value += state.players[card.controller].points * passiveCount(state, card, "pointsMight");
  if (passive === "trashMight")
    value += state.players[card.controller].trash.length * passiveCount(state, card, "trashMight");
  if (passive === "buffMight" && card.buff) value += passiveCount(state, card, "buffMight");
  const atBattlefield = state.battlefields.some((field) => field.id === card.location);
  const temporaryCountBonus = passiveCount(state, card, "temporaryHereCountMight");
  if (temporaryCountBonus && atBattlefield)
    value +=
      units(state, card.controller, card.location).filter(
        (unit) => keyword(state, unit, "temporary") > 0,
      ).length * temporaryCountBonus;
  if (passive === "buffedHereCountMight" && atBattlefield)
    value +=
      units(state, card.controller, card.location).filter((unit) => unit.buff).length *
      passiveCount(state, card, "buffedHereCountMight");
  if (
    passive === "eightRunesMight" &&
    board(state, card.controller).filter((c) => definition(c).kind === "rune").length >= 8
  )
    value += 4 * passiveCount(state, card, "eightRunesMight");
  for (const ally of board(state, card.controller)) {
    for (const text of rulesTextInstances(state, ally)) {
      if (!ally.attachedTo && def.kind === "unit")
        for (const bonus of text.behavior.xpBonuses ?? [])
          if ((state.players[ally.controller].xp ?? 0) >= bonus.minimum)
            value += bonus.friendlyUnitMight ?? 0;
      if (unitAuraApplies(state, ally, card, text.behavior.unitAura)) {
        value += text.behavior.unitAura?.might ?? 0;
        for (const bonus of text.behavior.unitAura?.conditionalMight ?? [])
          if (conditionMet(state, bonus.condition, ally.controller, ally, ally.location))
            value += bonus.amount;
      }
      const aura = !ally.attachedTo && text.behavior.taggedMight;
      if (aura && def.kind === "unit" && tags(state, card).includes(aura.tag)) value += aura.amount;
      if (
        ally.id !== card.id &&
        ally.location === card.location &&
        text.behavior.passive === "friendlyHereMight"
      )
        value += 1;
      if (
        ally.id !== card.id &&
        card.buff &&
        atBattlefield &&
        ally.location === card.location &&
        text.behavior.passive === "buffedHereMight"
      )
        value += 2;
    }
  }
  const role = combatRole(state, card);
  const field = state.battlefields.find((field) => field.id === card.location);
  if (role) {
    value += baseKeyword(state, card, role === "attack" ? "assault" : "shield");
    if (units(state, card.controller, card.location).length === 1) {
      if (
        role === "defend" &&
        field &&
        getGameplayCard(field.cardId).behavior?.passive === "defenderAlonePenalty"
      )
        value -= 2;
      if (passive === "aloneCombatMight" && inCombat(state, card))
        value += 2 * passiveCount(state, card, "aloneCombatMight");
      if (
        role === "defend" &&
        board(state, card.controller).some(
          (c) => definition(c).behavior?.passive === "defendAloneMight",
        )
      )
        value += 2;
    }
  }
  if (field && getGameplayCard(field.cardId).behavior?.passive === "warCamp") value += 1;
  if (field && def.kind === "unit" && def.champion)
    value += getGameplayCard(field.cardId).behavior?.championUnitMight ?? 0;
  const tagBonus = field && getGameplayCard(field.cardId).behavior?.unitTagMight;
  if (
    tagBonus &&
    hasCardKind(def, "unit") &&
    tagBonus.tags.some((tag) => tags(state, card).includes(tag))
  )
    value += tagBonus.amount;
  const fieldKeywordMight = field && getGameplayCard(field.cardId).behavior?.unitKeywordMight;
  if (
    fieldKeywordMight &&
    def.kind === "unit" &&
    baseKeyword(state, card, fieldKeywordMight.keyword) > 0
  )
    value += fieldKeywordMight.amount;
  for (const modifier of card.modifiers) value += modifier.amount;
  if (card.stunned && card.zone === "board") {
    const effects = units(state, other(card.controller), card.location)
      .filter((enemy) => !enemy.attachedTo)
      .flatMap((enemy) =>
        rulesTextInstances(state, enemy)
          .filter((text) => text.behavior.passive === "stunnedEnemiesHereMinusEight")
          .map((text) => ({ enemy, text })),
      )
      .sort((a, b) => (a.text.timestamp ?? 0) - (b.text.timestamp ?? 0));
    for (const { enemy, text } of effects) {
      const next = Math.min(value, Math.max(1, value - 8));
      if (value - next >= 1)
        reductions?.push({
          key: `${enemy.id}:${enemy.version}:${text.id ?? "native"}:${enemy.controller}`,
          controller: enemy.controller,
          source: enemy,
          amount: value - next,
        });
      value = next;
    }
  }
  return value;
}
export function matches(
  state: GameState,
  card: CardInstance,
  filter: UnitFilter,
  player: PlayerId,
  source: Source,
): boolean {
  if (
    filter.playedHere &&
    (!source.location ||
      card.location !== source.location ||
      (source.requiresSourceOnBoard &&
        (state.cards[source.id]?.zone !== "board" ||
          state.cards[source.id]?.version !== source.version)))
  )
    return false;
  if (
    filter.kind &&
    (filter.kind === "card"
      ? definition(card).token || !["unit", "gear", "spell"].includes(definition(card).kind)
      : filter.kind === "permanent"
        ? !["unit", "gear", "rune", "legend"].includes(definition(card).kind)
        : !hasCardKind(definition(card), filter.kind))
  )
    return false;
  if (
    filter.zone
      ? !(typeof filter.zone === "string" ? [filter.zone] : filter.zone).some(
          (zone) => zone === card.zone,
        )
      : filter.kind === "spell"
        ? card.zone !== "chain" ||
          (!state.chain.some((item) => item.spell === card.id) &&
            state.resolution?.item.spell !== card.id)
        : filter.kind === "legend"
          ? card.zone !== "legend"
          : card.zone !== "board" && !(filter.kind === "permanent" && card.zone === "legend")
  )
    return false;
  if (filter.oneOf && !filter.oneOf.some((option) => matches(state, card, option, player, source)))
    return false;
  if (filter.owner === "self" && card.owner !== player) return false;
  if (filter.owner === "opponent" && card.owner === player) return false;
  if (filter.domain && !definition(card).domains.includes(filter.domain)) return false;
  if (
    filter.canMoveToEventLocation &&
    (!source.eventLocation ||
      !moveDestinations(state, card, undefined, "choice", undefined, player).includes(
        source.eventLocation,
      ))
  )
    return false;
  if (filter.chosenChampion) {
    const chosenId = state.players[player].chosenChampion;
    const chosen = chosenId ? state.cards[chosenId] : undefined;
    if (!chosen || definition(card).name !== definition(chosen).name) return false;
  }
  if (filter.tag && !tags(state, card).includes(filter.tag)) return false;
  if (filter.name && definition(card).name !== filter.name) return false;
  if (filter.notTag && tags(state, card).includes(filter.notTag)) return false;
  if (filter.namedTag && (!source.chosenTag || !tags(state, card).includes(source.chosenTag)))
    return false;
  if (
    filter.movementEndpoint &&
    (!source.movement ||
      (card.location !== source.movement.origin && card.location !== source.movement.destination))
  )
    return false;
  if (filter.empowered !== undefined && !!card.empowered !== filter.empowered) return false;
  if (filter.token !== undefined && definition(card).token !== filter.token) return false;
  if (filter.attached !== undefined && filter.attached !== !!card.attachedTo) return false;
  if (
    filter.equipped !== undefined &&
    filter.equipped !==
      attachments(state, card).some((gear) => tags(state, gear).includes("Equipment"))
  )
    return false;
  if (
    filter.attachedToSource &&
    (card.attachedTo?.id !== source.id || card.attachedTo.version !== source.version)
  )
    return false;
  if (filter.keyword && keyword(state, card, filter.keyword, true) <= 0) return false;
  if (filter.withoutKeyword && keyword(state, card, filter.withoutKeyword) > 0) return false;
  if (!matchesControllerRelation(filter.relation, card.controller === player)) return false;
  if (filter.battlefield && !state.battlefields.some((field) => field.id === card.location))
    return false;
  if (filter.base && card.location !== base(card.controller)) return false;
  if (filter.location) {
    const location =
      typeof filter.location === "object"
        ? state.battlefields[filter.location.battlefield]?.id
        : base(filter.location === "friendlyBase" ? player : other(player));
    if (!location || card.location !== location) return false;
  }

  if (
    filter.here &&
    (!sourceLocation(state, source) || sourceLocation(state, source) !== card.location)
  )
    return false;
  if (
    filter.elsewhere &&
    (!card.location ||
      !sourceLocation(state, source) ||
      sourceLocation(state, source) === card.location)
  )
    return false;
  if (filter.other && source.id === card.id) return false;
  if (filter.banishedWith) {
    const linkedSource = source.linkSource ?? source;
    if (
      card.zone !== "banished" ||
      !(state.linkedBanishments ?? []).some(
        (link) =>
          link.key === filter.banishedWith &&
          link.source.id === linkedSource.id &&
          link.source.version === linkedSource.version &&
          link.cards.some((ref) => ref.id === card.id && ref.version === card.version),
      )
    )
      return false;
  }
  if (
    filter.linkedCards &&
    !source.linkedCards?.some((ref) => ref.id === card.id && ref.version === card.version)
  )
    return false;
  if (
    filter.otherThanLinkedSubject &&
    source.linkedSubject?.id === card.id &&
    source.linkedSubject.version === card.version
  )
    return false;
  if (filter.exhausted && card.ready) return false;
  if (filter.damaged && card.damage === 0) return false;
  if (filter.movedThisTurn !== undefined && (card.movesThisTurn ?? 0) > 0 !== filter.movedThisTurn)
    return false;
  if (filter.inShowdown && (!state.showdown || state.showdown.location !== card.location))
    return false;
  const combatOpponent = filter.inCombatWith,
    choosingSpell = filter.chosenBySpell;
  if (
    combatOpponent &&
    (!inCombat(state, card) ||
      !units(state, undefined, card.location).some(
        (unit) =>
          unit.id !== card.id &&
          inCombat(state, unit) &&
          matches(state, unit, combatOpponent, player, source),
      ))
  )
    return false;
  if (
    choosingSpell &&
    !state.chain.some(
      (item) =>
        item.spell &&
        (choosingSpell.relation === "friendly"
          ? item.controller === player
          : item.controller !== player) &&
        (!choosingSpell.domain ||
          getGameplayCard(item.source.cardId).domains.includes(choosingSpell.domain)) &&
        item.targets.some((group) =>
          group.some((ref) => ref.id === card.id && ref.version === card.version),
        ),
    )
  )
    return false;
  if (filter.inCombat && !inCombat(state, card)) return false;
  if (filter.attacking && combatRole(state, card) !== "attack") return false;
  if (filter.maxMight !== undefined && might(state, card) > filter.maxMight) return false;
  if (filter.minMight !== undefined && might(state, card) < filter.minMight) return false;
  if (filter.lessMightThanSource) {
    const comparison = state.cards[source.id];
    if (
      comparison?.zone !== "board" ||
      comparison.version !== source.version ||
      might(state, card) >= might(state, comparison)
    )
      return false;
  }
  if (filter.maxEnergy !== undefined) {
    const comparison = state.cards[source.id];
    if (
      typeof filter.maxEnergy === "object" &&
      "sourceMight" in filter.maxEnergy &&
      (comparison?.zone !== "board" || comparison.version !== source.version)
    )
      return false;
    const maximum =
      typeof filter.maxEnergy === "number"
        ? filter.maxEnergy
        : "sourceMight" in filter.maxEnergy
          ? might(state, comparison)
          : state.players[player].points + filter.maxEnergy.pointsOffset;
    if (definition(card).cost.energy > maximum) return false;
  }
  if (filter.maxPower !== undefined && definition(card).cost.power > filter.maxPower) return false;
  if (filter.minEnergy !== undefined && definition(card).cost.energy < filter.minEnergy)
    return false;
  if (filter.minPower !== undefined && definition(card).cost.power < filter.minPower) return false;
  return true;
}
/** A chain target has its own identity, independent of its source's board incarnation. */
export function chainTargetMatches(
  state: GameState,
  item: ChainItem,
  filter: TargetSpec,
  player: PlayerId,
  source: Source,
  context?: { ability: Ability; targets: readonly (readonly TargetRef[])[] },
): boolean {
  if (filter.kind !== "chain") return false;
  if (!matchesControllerRelation(filter.relation, item.controller === player)) return false;
  const chooses = filter.chooses;
  if (chooses) {
    // 359.3.e.9.a: board movement does not erase a choice; changing non-board zones does.
    const matching = new Set(
      item.targets.flat().flatMap((ref) => {
        const card = state.cards[ref.id];
        return card && card.version === ref.version && matches(state, card, chooses, player, source)
          ? [`${ref.id}:${ref.version}`]
          : [];
      }),
    );
    if (filter.choosesCount === undefined ? !matching.size : matching.size !== filter.choosesCount)
      return false;
  }
  if (filter.choosesTarget !== undefined && context) {
    const index = filter.choosesTarget;
    return (context.targets[index] ?? []).some((ref) => {
      const card = state.cards[ref.id];
      return (
        card &&
        card.version === ref.version &&
        targetMatches(state, card, context.ability, index, context.targets, player, source) &&
        item.targets.flat().some((chosen) => chosen.id === ref.id && chosen.version === ref.version)
      );
    });
  }
  return true;
}
export function candidates(
  state: GameState,
  filter: UnitFilter,
  player: PlayerId,
  source: Source,
): string[] {
  if (filter.kind === "player")
    return (["p1", "p2"] as const).filter((seat) =>
      matchesControllerRelation(filter.relation, seat === player),
    );
  if (filter.kind === "battlefield")
    return state.battlefields
      .filter(
        (field) =>
          (!filter.relation ||
            (field.controller != null &&
              matchesControllerRelation(filter.relation, field.controller === player))) &&
          (!filter.playedHere || field.id === source.location),
      )
      .filter(
        (field) =>
          !filter.occupiedBy ||
          units(
            state,
            filter.occupiedBy === "any"
              ? undefined
              : filter.occupiedBy === "friendly"
                ? player
                : other(player),
            field.id,
          ).length > 0,
      )
      .map((field) => field.id);
  if (filter.kind === "chain")
    return state.chain
      .filter((item) => chainTargetMatches(state, item, filter, player, source))
      .map((item) => item.id);
  return Object.values(state.cards)
    .filter((card) => matches(state, card, filter, player, source))
    .map((card) => card.id);
}
/** Untargetability applies to choices by spells/abilities, not area effects or cost payments. */
export function canBeTargeted(state: GameState, card: CardInstance, player: PlayerId): boolean {
  return !(
    card.zone === "board" &&
    card.controller !== player &&
    (card.enemyUntargetableThisTurn ||
      definition(card).behavior?.passive === "enemyUntargetable" ||
      (passiveCount(state, card, "enemyUntargetableOutsideCombat") > 0 && !inCombat(state, card)) ||
      (definition(card).kind === "unit" &&
        units(state, card.controller, card.location).some(
          (source) =>
            !source.attachedTo &&
            rulesTextInstances(state, source).some(
              (text) => text.behavior.protectWeakerFriendlyHere,
            ) &&
            might(state, card) < might(state, source),
        )) ||
      definition(card).behavior?.xpBonuses?.some(
        (bonus) =>
          bonus.enemyUntargetable && (state.players[card.controller].xp ?? 0) >= bonus.minimum,
      ))
  );
}
export function targetCandidates(
  state: GameState,
  filter: TargetSpec,
  player: PlayerId,
  source: Source,
): string[] {
  if (!targetInstructionActive(state, filter, player, source)) return [];
  return candidates(state, filter, player, source).filter(
    (id) => !state.cards[id] || canBeTargeted(state, state.cards[id], player),
  );
}
/** Candidates for one target role, respecting choices already made in other roles.
 * Cardinality and collective restrictions are still validated when the action is submitted.
 */
export function linkedTargetCandidates(
  state: GameState,
  ability: Ability,
  index: number,
  selected: readonly (readonly string[])[],
  player: PlayerId,
  source: Source,
): string[] {
  const spec = ability.targets?.[index];
  if (!spec) return [];
  const targets = selected.map((ids) =>
    ids.map((id) => ({ id, version: state.cards[id]?.version ?? 0 })),
  );
  return targetCandidates(state, spec, player, source).filter((id) => {
    if (spec.differentFrom !== undefined && selected[spec.differentFrom]?.includes(id))
      return false;
    if (spec.kind === "chain") {
      const item = state.chain.find((entry) => entry.id === id);
      return !!item && chainTargetMatches(state, item, spec, player, source, { ability, targets });
    }
    if (spec.kind === "player" || spec.kind === "battlefield") return true;
    const card = state.cards[id];
    return !!card && targetMatches(state, card, ability, index, targets, player, source);
  });
}
/** Target-to-target referents preserve the original unit incarnation and targeting restrictions. */
export function targetMatches(
  state: GameState,
  card: CardInstance,
  ability: Ability,
  index: number,
  targets: readonly (readonly TargetRef[])[],
  player: PlayerId,
  source: Source,
  visited = new Set<number>(),
): boolean {
  const spec = ability.targets?.[index];
  if (
    !spec ||
    !targetInstructionActive(state, spec, player, source) ||
    visited.has(index) ||
    !canBeTargeted(state, card, player) ||
    !matches(state, card, spec, player, source)
  )
    return false;
  if (
    spec.playedHereUnlessTarget !== undefined &&
    card.location !== source.location &&
    !(targets[spec.playedHereUnlessTarget] ?? []).some((ref) => ref.id === source.location)
  )
    return false;
  if (spec.atBattlefieldTarget !== undefined) {
    const battlefieldSpec = ability.targets?.[spec.atBattlefieldTarget];
    if (
      battlefieldSpec?.kind !== "battlefield" ||
      !(targets[spec.atBattlefieldTarget] ?? []).some(
        (ref) =>
          card.location === ref.id &&
          targetCandidates(state, battlefieldSpec, player, source).includes(ref.id),
      )
    )
      return false;
  }
  visited.add(index);
  if (
    spec.lessMightThanTarget !== undefined &&
    !(targets[spec.lessMightThanTarget] ?? []).some((ref) => {
      const comparison = state.cards[ref.id];
      return (
        comparison &&
        comparison.version === ref.version &&
        might(state, card) < might(state, comparison) &&
        targetMatches(
          state,
          comparison,
          ability,
          spec.lessMightThanTarget!,
          targets,
          player,
          source,
          new Set(visited),
        )
      );
    })
  )
    return false;
  return [spec.attachedToTarget, spec.atTargetLocation, spec.differentLocationFrom].every(
    (targetIndex, relation) =>
      targetIndex === undefined ||
      (targets[targetIndex] ?? []).some((ref) => {
        if (relation === 2 && ability.targets?.[targetIndex]?.kind === "battlefield")
          return (
            !!card.location &&
            card.location !== ref.id &&
            targetCandidates(state, ability.targets[targetIndex], player, source).includes(ref.id)
          );
        const unit = state.cards[ref.id];
        return (
          !!unit &&
          unit.version === ref.version &&
          (relation === 0
            ? card.attachedTo?.id === ref.id && card.attachedTo.version === ref.version
            : !!card.location &&
              !!unit.location &&
              (relation === 1
                ? card.location === unit.location
                : card.location !== unit.location)) &&
          targetMatches(
            state,
            unit,
            ability,
            targetIndex,
            targets,
            player,
            source,
            new Set(visited),
          )
        );
      }),
  );
}

export function conditionMet(
  state: GameState,
  condition: Condition | undefined,
  player: PlayerId,
  subject?: CardInstance,
  location?: Location,
  source = subject,
  excludePlayedCard?: string,
): boolean {
  if (condition && typeof condition === "object" && "paidCardEnergy" in condition)
    return source?.playPaidCardEnergy?.[condition.paidCardEnergy] !== undefined;
  if (condition === "fewerRunesThanOpponent")
    return (
      board(state, player).filter((card) => hasCardKind(definition(card), "rune")).length <
      board(state, other(player)).filter((card) => hasCardKind(definition(card), "rune")).length
    );
  if (condition === "sameNameInTrash")
    return (
      !!source &&
      state.players[player].trash.some(
        (id) => definition(state.cards[id]).name === definition(source).name,
      )
    );
  if (condition && typeof condition === "object" && "not" in condition)
    return !conditionMet(
      state,
      condition.not,
      player,
      subject,
      location,
      source,
      excludePlayedCard,
    );
  if (condition === "sourceEmpowered") return !!source?.empowered;
  if (condition === "sourceUndamagedThisTurn") return !!source && !source.damagedThisTurn;
  if (condition && typeof condition === "object" && "all" in condition)
    return condition.all.every((part) =>
      conditionMet(state, part, player, subject, location, source, excludePlayedCard),
    );
  if (condition && typeof condition === "object" && "handSize" in condition)
    return state.players[player].hand.length === condition.handSize;
  if (condition === "notConqueredThisTurn") return !!source && !source.conqueredThisTurn;
  if (condition === "attackingWithAnother")
    return (
      !!source &&
      combatRole(state, source) === "attack" &&
      inCombat(state, source) &&
      units(state, player, source.location).some(
        (unit) => unit.id !== source.id && combatRole(state, unit) === "attack",
      )
    );
  if (condition === "enemyStunnedUnitHere")
    return (
      !!source?.location &&
      units(state, other(player), source.location).some((unit) => unit.stunned)
    );
  if (condition === "enemyStunnedUnit")
    return units(state, other(player)).some((unit) => unit.stunned);
  if (condition === "sourceInShowdown")
    return (
      inShowdown(state) && source?.zone === "board" && source.location === state.showdown?.location
    );
  if (condition === "inShowdown") return inShowdown(state);
  if (condition === "attackExcessFive") {
    if (state.showdown?.attacker !== player) return false;
    condition = { minimumExcessCombatDamage: 5 };
  }
  if (condition === "yourBeginning")
    return (
      state.phase === "start" && state.startPhase === "beginning" && state.turnPlayer === player
    );
  if (condition === "friendlyTokenDiedThisTurn")
    return (state.players[player].tokensDiedThisTurn ?? 0) > 0;
  if (condition === "friendlyUnitOrGearDiedThisTurn")
    return (state.players[player].unitsOrGearDiedThisTurn ?? 0) > 0;
  if (condition === "unitDiedThisTurn")
    return Object.values(state.players).some((p) => (p.unitsDiedThisTurn ?? 0) > 0);
  if (condition === "friendlyUnitDiedInBeginning")
    return (state.players[player].unitsDiedInBeginningThisTurn ?? 0) > 0;
  if (typeof condition === "object") {
    if ("showedOff" in condition) return !!source?.shownOff?.[condition.showedOff]?.length;
    if ("controlledTotalMight" in condition)
      return (
        units(state, player)
          .filter((unit) => !condition.controlledTotalMight.other || unit.id !== source?.id)
          .reduce((total, unit) => total + might(state, unit), 0) >=
        condition.controlledTotalMight.minimum
      );
    if ("cardsDrawnThisTurn" in condition)
      return (state.players[player].cardsDrawnThisTurn ?? 0) === condition.cardsDrawnThisTurn;
    if ("minimumExcessCombatDamage" in condition)
      return (
        !!state.showdown?.combat &&
        [state.showdown.attacker, state.showdown.defender].includes(player) &&
        state.showdown.location === location &&
        (state.showdown.excessDamage?.[player] ?? 0) >= condition.minimumExcessCombatDamage
      );
    if ("minimumSpellEnergySpent" in condition)
      return (
        (state.players[player].maximumSpellEnergySpentThisTurn ?? 0) >=
        condition.minimumSpellEnergySpent
      );
    if ("minimumXp" in condition) return (state.players[player].xp ?? 0) >= condition.minimumXp;
    if ("controlledBattlefieldUnitCount" in condition)
      return state.battlefields.some(
        (field) =>
          field.controller === player &&
          units(state, undefined, field.id).length === condition.controlledBattlefieldUnitCount,
      );
    if ("controlledCount" in condition) {
      const count = condition.controlledCount;
      const actual = board(state, player).filter(
        (card) =>
          (count.empowered === undefined || !!card.empowered === count.empowered) &&
          (!count.kind || hasCardKind(definition(card), count.kind)) &&
          (!count.kinds || count.kinds.some((kind) => hasCardKind(definition(card), kind))) &&
          (!count.keyword || keyword(state, card, count.keyword) > 0) &&
          (!count.tag || tags(state, card).includes(count.tag)) &&
          (!count.other || card.id !== source?.id) &&
          (!count.atBase || card.location === base(player)) &&
          (!count.atBattlefield ||
            state.battlefields.some((field) => field.id === card.location)) &&
          (!count.here || (!!location && card.location === location)) &&
          (count.minMight === undefined || might(state, card) >= count.minMight),
      ).length;
      return actual >= count.minimum && (count.maximum === undefined || actual <= count.maximum);
    }
    if ("handSizeAtMost" in condition)
      return state.players[player].hand.length <= condition.handSizeAtMost;
    if ("finalizedKind" in condition)
      return (state.players[player].finalizedKinds ?? []).includes(condition.finalizedKind);
    return (state.players[player].playedTags ?? []).includes(condition.playedTag);
  }
  if (condition === "otherFriendlyMech")
    return units(state, player).some(
      (card) => card.id !== source?.id && tags(state, card).includes("Mech"),
    );
  if (condition === "chosenEnemyUnit")
    return (state.players[player].enemyUnitTargetsThisTurn ?? 0) >= 1;
  if (condition === "chosenEnemyTwice")
    return (state.players[player].enemyTargetsThisTurn ?? 0) >= 2;
  if (condition === "inCombat") return !!source && inCombat(state, source);
  if (condition === "conquerUncontrolled")
    return !!state.showdown?.conqueredFromUncontrolled && state.showdown.location === location;
  if (condition === "oneOnOne")
    return (
      !!subject?.location &&
      units(state, subject.controller, subject.location).length === 1 &&
      units(state, other(subject.controller), subject.location).length === 1
    );
  if (condition === "enemyAloneHere")
    return !!location && units(state, other(player), location).length === 1;
  if (condition === "alone")
    return !!subject?.location && units(state, subject.controller, subject.location).length === 1;
  if (condition === "enemyControlsBattlefield")
    return state.battlefields.some((field) => field.controller === other(player));
  if (condition === "yourNearVictory")
    return state.players[player].points >= victoryScore(state) - 3;
  if (condition === "enemyNearVictory")
    return state.players[other(player)].points >= victoryScore(state) - 3;
  if (condition === "controlledBattlefield")
    return state.battlefields.some((field) => field.id === location && field.controller === player);
  if (condition === "canSwapBattlefieldBack")
    return !!state.battlefields.find((field) => field.id === location)?.replacedCards?.length;
  if (condition === "secondMove") return subject?.movesThisTurn === 2;
  if (condition === "firstMove") return subject?.movesThisTurn === 1;
  if (condition === "readyEnemyHere")
    return !!location && units(state, other(player), location).some((card) => card.ready);
  if (condition === "friendlyPoro")
    return units(state, player).some((card) => tags(state, card).includes("Poro"));
  if (condition === "hiddenHere")
    return (
      !!location &&
      Object.values(state.cards).some(
        (card) =>
          card.zone === "hidden" && card.controller === player && card.location === location,
      )
    );
  if (condition === "hiddenAtBattlefield")
    return Object.values(state.cards).some(
      (card) =>
        card.zone === "hidden" &&
        card.controller === player &&
        state.battlefields.some((field) => field.id === card.location),
    );
  if (condition === "firstBeginning") {
    const turnPlayer = state.players[state.turnPlayer];
    return turnPlayer.turns - (turnPlayer.skippedBeginningPhases ?? 0) === 1;
  }
  if (condition === "sevenUnitsHere")
    return !!location && units(state, player, location).length >= 7;
  if (condition === "secondCard") return state.players[player].played === 2;
  if (condition === "opponentsTurn") return state.turnPlayer !== player;
  if (condition === "yourTurn") return state.turnPlayer === player;
  if (condition === "runeDeckEmpty") return state.players[player].runeDeck.length === 0;
  if (condition === "sourceAtControlledBattlefield")
    return (
      source?.zone === "board" &&
      state.battlefields.some(
        (field) => field.id === source.location && field.controller === player,
      )
    );
  if (condition === "noOpenBattlefields")
    return !state.battlefields.some(
      (field) => !field.controller && !units(state, undefined, field.id).length,
    );
  if (condition === "playedFromHidden") return source?.playedFrom === "hidden";
  if (condition === "unitOrGearPlayedToBattlefield")
    return !!state.players[player].unitOrGearPlayedToBattlefield;
  if (condition === "showedOff") return source?.shownOff !== undefined;
  if (condition === "sourceAtBattlefield")
    return !!source && state.battlefields.some((field) => field.id === source.location);
  if (condition === "lowHand") return state.players[player].hand.length <= 1;
  if (condition === "legion")
    return (state.players[player].finalizedCards ?? []).some((id) => id !== excludePlayedCard);
  if (condition === "moveOtherBattlefield")
    return (
      !!location &&
      state.battlefields.some((field) => field.id === location) &&
      location !== source?.location
    );
  if (condition === "moveBattlefield")
    return !!subject && state.battlefields.some((field) => field.id === subject.location);
  if (condition === "thirdMove") return subject?.movesThisTurn === 3;
  if (condition === "spell5")
    return (
      !!subject && definition(subject).kind === "spell" && definition(subject).cost.energy >= 5
    );
  if (condition === "fourUnitsHere")
    return !!location && units(state, player, location).length >= 4;
  return true;
}
/** Conflicting Tank/Backline instructions allow the assigning player to choose either. */
/** Prospective damage uses its actor; cleanup uses the players with damage already marked. */
export function lethalDamage(
  state: GameState,
  card: CardInstance,
  incomingPlayer?: PlayerId,
): number {
  const enemy = other(card.controller);
  if (
    (incomingPlayer === enemy || (card.damageBy?.[enemy] ?? 0) > 0) &&
    board(state, enemy).some((source) => passiveCount(state, source, "lethalEnemyDamage") > 0)
  )
    return 1;
  return Math.max(1, might(state, card));
}
export function damageRanks(state: GameState, card: CardInstance, player: PlayerId): number[] {
  const ignoreTank =
    state.battlefields.some((field) => field.id === card.location) &&
    units(state, player, card.location).some(
      (source) => passiveCount(state, source, "ignoreTankHere") > 0,
    );
  const tank = !ignoreTank && keyword(state, card, "tank") > 0;
  const backline = keyword(state, card, "backline") > 0;
  return tank && backline ? [0, 2] : tank ? [0] : backline ? [2] : [1];
}

/** Effect-driven movement has no inherent ready/exhaust or Ganking requirement. */
/** Taxes belong to the actor performing the movement, once per destination per instruction. */
export function movementCost(
  state: GameState,
  actor: PlayerId,
  moves: readonly { card: CardInstance; destination: Location }[],
): Cost {
  const unitMoves = moves.filter(({ card }) => hasCardKind(definition(card), "unit"));
  const destinations = unitMoves.map((move) => move.destination);
  const cost: Cost = { energy: 0, power: 0, domains: [] };
  for (const source of board(state, other(actor))) {
    if (source.attachedTo || !source.location || !destinations.includes(source.location)) continue;
    for (const { behavior } of rulesTextInstances(state, source)) {
      const tax = behavior.enemyMoveHereCost;
      if (tax && state.battlefields.some((field) => field.id === source.location)) {
        cost.energy += tax.energy;
        cost.power += tax.power;
        cost.domains = [...cost.domains, ...tax.domains];
      }
      if (
        behavior.enemyGroupMoveHerePower &&
        state.battlefields.some((field) => field.id === source.location)
      )
        cost.power +=
          behavior.enemyGroupMoveHerePower *
          Math.max(0, unitMoves.filter((move) => move.destination === source.location).length - 1);
    }
  }
  return cost;
}
/** The standard move's location permission is separate from movement prohibitions and costs. */
export function standardMoveConnected(
  state: GameState,
  card: CardInstance,
  destination: Location,
): boolean {
  return (
    card.location === base(card.controller) ||
    destination === base(card.controller) ||
    keyword(state, card, "ganking") > 0 ||
    state.battlefields.some(
      (field) =>
        field.id === destination &&
        getGameplayCard(field.cardId).behavior?.unitsMoveHereFromAnywhere,
    )
  );
}
export function moveDestinations(
  state: GameState,
  card: CardInstance,
  restriction?: MovementRestriction,
  stage: "choice" | "resolution" = "resolution",
  basePlayer = card.controller,
  actor = card.controller,
): Location[] {
  if (card.attachedTo || card.cannotMoveThisTurn) return [];
  if (
    state.battlefields.some((field) => field.id === card.location) &&
    rulesTextInstances(state, card).some(({ behavior }) => behavior.cannotMoveFromBattlefield)
  )
    return [];
  if (stage === "resolution" && card.cannotMoveBy?.includes(actor)) return [];
  if (
    stage === "resolution" &&
    actor !== card.controller &&
    (rulesTextInstances(state, card).some((text) => text.behavior.cannotBeMovedByEnemies) ||
      attachments(state, card).some(
        (gear) => definition(gear).behavior?.attachment?.cannotBeMovedByEnemies,
      ))
  )
    return [];
  const origin = state.battlefields.find((field) => field.id === card.location);
  return [base(basePlayer), ...state.battlefields.map((field) => field.id)].filter(
    (destination) =>
      destination !== card.location &&
      !(
        stage === "resolution" &&
        destination === base(basePlayer) &&
        (rulesTextInstances(state, card).some((text) => text.behavior.cannotMoveToBase) ||
          (origin && getGameplayCard(origin.cardId).behavior?.passive === "lair") ||
          (definition(card).kind === "unit" &&
            board(state).some(
              (source) => definition(source).behavior?.passive === "forbidMoveToBase",
            )))
      ) &&
      (restriction !== "occupiedEnemyBattlefield" ||
        state.battlefields.some(
          (field) =>
            field.id === destination &&
            field.controller &&
            field.controller !== card.controller &&
            units(state, undefined, destination).length > 0,
        )) &&
      (restriction !== "controlledBattlefield" ||
        state.battlefields.some(
          (field) => field.id === destination && field.controller === card.controller,
        )) &&
      (restriction !== "friendlyOccupied" ||
        units(state, card.controller, destination).length > 0) &&
      (restriction !== "open" ||
        state.battlefields.some(
          (field) =>
            field.id === destination &&
            !field.controller &&
            !units(state, undefined, destination).length,
        )) &&
      (restriction !== "battlefield" || destination !== base(basePlayer)) &&
      (restriction !== "baseLink" ||
        card.location === base(basePlayer) ||
        destination === base(basePlayer)),
  );
}
/** Restrictions apply even when an effect grants a different play location (355.17.b). */
export function unitPlayAllowed(
  state: GameState,
  player: PlayerId,
  card: GameplayCard,
  location: Location,
): boolean {
  if (
    (card.behavior?.keywords?.deploy ?? 0) > 0 &&
    !state.battlefields.some((field) => field.id === location)
  )
    return false;
  if (card.kind !== "unit") return true;
  const field = state.battlefields.find((field) => field.id === location);
  return (
    (location === base(player) || !!field) &&
    (card.behavior?.playRestriction !== "firstThreeOwnTurns" ||
      state.turnPlayer !== player ||
      state.players[player].turns > 3) &&
    (!warded(state, player) || location === base(player)) &&
    (!field || getGameplayCard(field.cardId).behavior?.passive !== "forbidUnitPlaysHere") &&
    (card.behavior?.playRestriction !== "conqueredThisTurn" ||
      !!state.players[player].conqueredThisTurn?.includes(location))
  );
}
/** Ambush grants Reaction only while playing to an eligible battlefield (822.1). */
export function ambushLocation(
  state: GameState,
  player: PlayerId,
  card: GameplayCard,
  location: Location,
): boolean {
  return (
    (card.behavior?.keywords?.ambush ?? 0) > 0 &&
    state.battlefields.some((field) => field.id === location) &&
    units(state, card.behavior?.ambushEnemyOccupied ? undefined : player, location).length > 0
  );
}
export function dragonRoostLocations(state: GameState, card: GameplayCard): Location[] {
  return hasCardKind(card, "unit") && card.tags.includes("Dragon")
    ? state.battlefields
        .filter(
          (field) => getGameplayCard(field.cardId).behavior?.dragonPlayPowerCost !== undefined,
        )
        .map((field) => field.id)
    : [];
}
export function nextUnitAnyBattlefield(state: GameState, player: PlayerId): boolean {
  return (state.players[player].nextUnitPlays ?? []).some((benefit) => benefit.anyBattlefield);
}
export function playLocations(
  state: GameState,
  player: PlayerId,
  card: GameplayCard,
  paidLocations: readonly Location[] = [],
): Location[] {
  if ((card.behavior?.keywords?.deploy ?? 0) > 0)
    return state.battlefields
      .map((field) => field.id)
      .filter((location) => unitPlayAllowed(state, player, card, location));
  const open =
    card.behavior?.playLocation === "open" ||
    board(state, player).some((ally) => definition(ally).behavior?.passive === "openUnits");
  const enemyAlone =
    card.behavior?.playLocation === "enemyAlone" ||
    board(state, player).some(
      (ally) => !ally.attachedTo && passiveCount(state, ally, "enemyAloneUnits") > 0,
    );
  return [
    base(player),
    ...state.battlefields
      .filter(
        (field) =>
          field.controller === player ||
          card.behavior?.playLocation === "anyBattlefield" ||
          (card.kind === "unit" && nextUnitAnyBattlefield(state, player)) ||
          paidLocations.includes(field.id) ||
          ambushLocation(state, player, card, field.id) ||
          (enemyAlone && units(state, other(player), field.id).length === 1) ||
          (open && !field.controller && !units(state, undefined, field.id).length) ||
          (card.behavior?.playLocation === "attacking" &&
            state.showdown?.combat &&
            state.showdown.attacker === player &&
            state.showdown.location === field.id) ||
          (card.behavior?.playLocation === "enemyOccupied" &&
            field.controller === other(player) &&
            units(state, undefined, field.id).length > 0),
      )
      .map((field) => field.id),
  ].filter((location) => unitPlayAllowed(state, player, card, location));
}

/** Keep inclusion-maximal compatible mandatory location requirements (355.17). */
export function pendingPlayLocations(
  state: GameState,
  pending: PendingPlay,
  paidLocations: readonly Location[] = [],
): Location[] {
  const card = definition(state.cards[pending.card]);
  const requirements = [
    ...(pending.locationRequirements ?? []),
    ...(pending.location ? [pending.location] : []),
  ];
  if (!requirements.length)
    return card.kind === "unit" || (card.behavior?.keywords?.deploy ?? 0) > 0
      ? [
          ...new Set([
            ...playLocations(state, pending.controller, card, paidLocations),
            ...(pending.additionalLocation ? [pending.additionalLocation] : []),
          ]),
        ].filter((location) => unitPlayAllowed(state, pending.controller, card, location))
      : [base(pending.controller)];
  return requiredPlayLocations(state, pending.controller, card, requirements);
}
export function requiredPlayLocations(
  state: GameState,
  player: PlayerId,
  card: GameplayCard,
  requirements: NonNullable<PendingPlay["locationRequirements"]>,
): Location[] {
  const locations = [base(player), ...state.battlefields.map((field) => field.id)];
  const choices = locations.map((location) => ({
    location,
    satisfied: requirements.flatMap((requirement, index) =>
      (
        requirement === "battlefield"
          ? state.battlefields.some((field) => field.id === location)
          : requirement === "controlledBattlefield"
            ? state.battlefields.some(
                (field) => field.id === location && field.controller === player,
              )
            : typeof requirement === "object"
              ? requirement.oneOf.includes(location)
              : location === requirement
      )
        ? [index]
        : [],
    ),
  }));
  return choices
    .filter(
      (choice) =>
        choice.satisfied.length &&
        !choices.some(
          (other) =>
            other.satisfied.length > choice.satisfied.length &&
            choice.satisfied.every((index) => other.satisfied.includes(index)),
        ),
    )
    .map((choice) => choice.location)
    .filter((location) => unitPlayAllowed(state, player, card, location));
}
