/**
 * Gundam TCG — Effect Executor
 *
 * Executes a CardEffect's steps against live game state, mutating GundamG
 * through the framework's write APIs.
 *
 * This is the WRITE layer, complementing the READ-ONLY effect-resolver.ts in
 * the engine's runtime (which only pre-computes targets without mutating state).
 *
 * Usage inside a move:
 *   const effect = definition.effects?.[i];
 *   if (effect) executeCardEffect(effect, buildEffectCtx(G, playerId, cardId, framework));
 */

import type {
  Card,
  CardEffect,
  ChooseOneDirective,
  Directive,
  EffectDirective,
  EffectAction,
  ConditionalDirective,
  EffectCondition,
  TargetFilter,
  UnitCard,
  Zone,
} from "@tcg/gundam-types";
import { BASE_TOKEN_PRINTINGS, exbExBase001, exrExResource001 } from "@tcg/gundam-token-data";
import type { CardInstanceId, PlayerId } from "../../types/branded.ts";
import type { RuntimeCard } from "../../types/base-card.ts";
import type { FrameworkWriteAPI } from "../../types/move-types.ts";
import type {
  GundamG,
  ContinuousEffectEntry,
  ContinuousEffectPayload,
  PendingEffect,
  PostResolveAction,
  CommandActivationOrigin,
} from "../types.ts";
import {
  buildTargetResolutionContext,
  getAvailableResources,
  getEffectiveStats,
  hasKeyword,
  isSupportActivatedEffect,
  isLinkUnit,
} from "../rules/derived-state.ts";
import { evaluateCondition, evaluateTargetFilter } from "../../runtime/target-dsl.ts";
import { emitGundamLog } from "../logging.ts";
import {
  handleChosenDiscardAction,
  handleDrawAction,
  handleMillDeckAction,
} from "./handlers/draw.ts";
import {
  handleDealDamageAction,
  handleRecoverHPAction,
  handleRestAction,
  handleSetActiveAction,
  handleDestroyAction,
  handleDestroyTopOpponentShields,
  handleExileAction,
} from "./handlers/combat.ts";
import {
  handleReturnToHandAction,
  handlePlaceInTrashAction,
  handleReturnPairedPilotToHandAction,
  handleReturnPairedCardToDeckAction,
  handleReturnToDeckAction,
  handleDeployAction,
  handleDeployTokenAction,
  handleDeploySelfAction,
} from "./handlers/movement.ts";
import {
  handleGrantKeywordAction,
  handleStatModifierAction,
  handlePairPilotAction,
  mapDuration,
} from "./handlers/modifiers.ts";
import { handleLookAtTopDeckAction, handleDeployFromTrashAction } from "./handlers/deck.ts";
import { canPlaceResource, payCost as payEffectCost } from "../moves/core/play-card-shared.ts";
import { emitGundamEvent } from "../events.ts";
import {
  evaluateLegalTargets,
  matchesTriggerCard,
  enqueuePendingEffect,
  enqueueMoveCompletionFence,
  enqueueObserverTriggers,
  recordUnitEffectPayment,
  enqueueOwnCardTriggers,
  nextPendingEffectId,
  requiredTargetAssignmentExists,
} from "./pending-effects.ts";
import { firstSegmentActivationGateSatisfied, getFilterCountBounds } from "./target-legality.ts";
import { enqueueBaseSectionExcessManagement } from "../rules/base-section-excess.ts";
import { resolveDirectBattle } from "../lifecycle/battle-phase/combat/resolve-direct.ts";

function recordActivatedCommand(cardId: string, ctx: EffectExecutionContext): void {
  const definition = ctx.framework.cards.getDefinition(cardId) as Card | undefined;
  if (
    definition?.type === "command" &&
    !ctx.G.turnMetadata.activatedCommandThisTurn.includes(cardId)
  ) {
    ctx.G.turnMetadata.activatedCommandThisTurn.push(cardId);
  }
}

function enqueueIndirectCommandActivation(
  cardId: string,
  timing: "main" | "action",
  ctx: EffectExecutionContext,
  origin?: CommandActivationOrigin,
): boolean {
  const definition = ctx.framework.cards.getDefinition(cardId) as Card | undefined;
  if (definition?.type !== "command") return false;

  const effectIndex = (definition.effects ?? []).findIndex(
    (effect) =>
      effect.type === "command" &&
      ((effect.activation.timing ?? []) as readonly string[]).includes(timing),
  );
  if (effectIndex < 0) return false;
  const effect = definition.effects![effectIndex] as CardEffect;
  const pending: PendingEffect = {
    id: "__indirect_command_legality__",
    controllerId: ctx.sourcePlayerId,
    sourceCardId: cardId,
    commandActivationOrigin:
      origin ??
      (((ctx.currentEffect?.activation.timing ?? []) as readonly string[]).includes("burst")
        ? { kind: "activatedFromShield" }
        : { kind: "activatedFromTrash" }),
    effect,
    effectIndex,
    kind: ((ctx.currentEffect?.activation.timing ?? []) as readonly string[]).includes("burst")
      ? "burst"
      : "command",
    chosenTargets: ctx.chosenTargets,
  };
  const tgtCtx = buildTargetResolutionContext(ctx.G, ctx.sourcePlayerId, ctx.framework, {
    ...targetResolutionOptions(ctx),
    sourceCardId: cardId,
  });
  // evaluateLegalTargets returns null when the first public choose is
  // unchoosable (no prompt). Treat that as "does not activate" so Burst /
  // paired-card replays do not record commandEffectActivated (10-2-2).
  if (!firstSegmentActivationGateSatisfied(effect.directives, tgtCtx)) return false;
  const targetResolution = evaluateLegalTargets(pending, ctx.G, ctx.framework);
  if (targetResolution && !requiredTargetAssignmentExists(targetResolution.groups)) return false;

  // Indirect activation is not playing the Command (rule 3-4-3/3-4-4).
  // Preserve its current zone and any Pair assignment. A Burst/Discard
  // replay therefore remains in trash, while a paired Special Move remains
  // paired in the battle area for the duration of its Main effect.
  recordActivatedCommand(cardId, ctx);
  enqueueObserverTriggers(
    ctx.G,
    {
      type: "commandEffectActivated",
      cardId,
      playerId: ctx.sourcePlayerId,
      timing,
    },
    ctx.framework,
    cardId,
    { preempt: true },
  );
  enqueuePendingEffect(
    ctx.G,
    {
      ...pending,
      id: nextPendingEffectId(ctx.G),
    },
    ctx.framework,
    { preempt: true },
  );
  return true;
}

// =============================================================================
// Execution Context
// =============================================================================

export interface EffectExecutionContext {
  /** Game state draft (mutable) */
  G: GundamG;
  /** Player whose effect is firing */
  sourcePlayerId: string;
  /** Player whose card/effect originated this queue chain. */
  effectOriginPlayerId?: string;
  /** Card whose effect is firing (undefined for anonymous effects) */
  sourceCardId?: string;
  /** Rules identity captured when a queued paired-Pilot effect triggered. */
  sourceIdentityCardId?: string;
  /** Stable Command provenance for legality checks and effect observers. */
  commandActivationOrigin?: CommandActivationOrigin;
  /** Current structured effect being executed. */
  currentEffect?: CardEffect;
  /** Top-level directive index currently being executed. */
  currentDirectiveIndex?: number;
  /** Framework write API for zone/card/event access */
  framework: FrameworkWriteAPI;
  /**
   * Instance IDs explicitly chosen by the player as targets for this effect.
   * When provided, the executor must use these IDs verbatim for any action
   * whose target filter produced candidates — target filters are only used
   * to validate membership, not to auto-pick.
   *
   * Rule 10-1-8-1-1: "If a command effect requires choosing a target, playing
   * that Command card is not possible if that target cannot be chosen."
   */
  chosenTargets?: readonly string[];
  /** Player target answers captured for each staged top-level directive. */
  chosenTargetsByDirective?: Record<number, readonly string[]>;
  /** Last target ids resolved by the previous executed action in this directive list. */
  previousResolvedTargets?: readonly string[];
  /** Captured before destroyed tokens leave the game. A prevented destruction has no owner here. */
  destroyedUnitOwners?: readonly string[];
  /**
   * Answers to "you may" optional directives (rule 10-1-3), keyed by the
   * top-level directive index. `true` activates the directive, `false`
   * skips it. Missing entries default to activating the directive
   * (backwards-compat with pre-PR-F.2 behaviour where optional directives
   * always ran). Surfaced via `PendingOptionalPrompt` and plumbed through
   * by `resolveEffect`.
   */
  optionalAnswers?: Record<number, boolean>;
  /**
   * Answers to `ChooseOneDirective` prompts (modal "do A or B" effects),
   * keyed by the top-level directive index and storing the index into
   * `options[]` the controller picked. Missing entries default to option 0
   * so triggered/burst effects (which auto-resolve without a player input
   * window) still execute deterministically. Surfaced via
   * `PendingChooseOnePrompt` and plumbed through by `resolveEffect`.
   */
  chooseOneAnswers?: Record<number, number>;
  /** Answers to `lookAtTopDeck` routing prompts, keyed by top-level directive index. */
  deckLookAnswers?: Record<number, import("../types.ts").DeckLookAnswer>;
  /**
   * Cleanup inherited from the pending effect currently being executed.
   * `resolveThenQueue` transfers this onto its queued continuation so Command
   * cleanup waits until the whole "Then" chain has ended.
   */
  postActions?: readonly PostResolveAction[];
  postActionState?: { deferredToFollowUp?: boolean };
  /** Follow-up evaluated after command cleanup, retained across staged effects. */
  afterResolutionEffect?: CardEffect;
  /**
   * Breach value captured while both battle participants are still in play.
   * Battle-context constant effects may stop matching after the defeated
   * Unit leaves, but the already-triggered keyword still resolves.
   */
  battleDestroyBreachValue?: number;
  /**
   * Injected when this effect fires as an observer of a game event (rule 10-1-6-1).
   * Carries context about the triggering event for future use.
   *
   * Forward the origin zone to the target context so conditional branches
   * resolve with the same limits used for the pending target choice.
   */
  triggerContext?: {
    kind: "unitDeployed" | "baseDeployed" | "cardEvent";
    deployedCardId?: string;
    deployedByPlayerId?: string;
    fromZone?: Zone;
    cardId?: string;
    eventType?: string;
    playerId?: string;
    eventSourceCardId?: string;
    pairedPilotId?: string;
    defeatedCardId?: string;
    defeatedPairedPilotId?: string;
    paidResources?: number;
    paidExResources?: number;
    damagedBy?: string;
    destroyedBy?: string;
    damageType?: "battle" | "effect";
    attackTargetId?: string;
  };
}

function millDeckAndRecordMoves(
  count: number,
  playerId: string,
  ctx: EffectExecutionContext,
): string[] {
  const milledIds = handleMillDeckAction(count, playerId, ctx.framework);
  for (const cardId of milledIds) {
    emitGundamLog(ctx.framework, {
      type: "gundam.effect.movedToZone",
      values: { cardId, from: "deck", to: "trash" },
      visibility: { mode: "PUBLIC" },
      category: "rules",
    });
  }
  return milledIds;
}

// =============================================================================
// Public API
// =============================================================================

export interface ExecuteCardEffectOptions {
  /**
   * Set by the pending-effect drain / resolveEffect paths to suppress
   * re-evaluating `duringPair` / `duringLink` gates at execution time
   * — those were already checked at enqueue (see
   * `pending-effects.effectConditionsMet`), and a delayed Destroyed
   * trigger's source has typically left the battle area by the time
   * the queue drains it.
   *
   * Default `false` so direct call sites (deploy observers,
   * `activateTiming` re-fires, etc.) still respect pair/link
   * preconditions.
   */
  skipPairLinkRecheck?: boolean;
}

function targetResolutionOptions(ctx: EffectExecutionContext): {
  sourceCardId?: string;
  selfIdentityCardId?: string;
  eventSourceCardId?: string;
  deployedFromZone?: Zone;
} {
  const destroyedHostForPilot =
    ctx.triggerContext?.kind === "cardEvent" &&
    ctx.triggerContext.eventType === "unitDestroyed" &&
    ctx.triggerContext.pairedPilotId === ctx.sourceCardId
      ? ctx.triggerContext.cardId
      : undefined;
  return {
    sourceCardId: ctx.sourceCardId,
    eventSourceCardId: ctx.triggerContext?.eventSourceCardId,
    deployedFromZone: ctx.triggerContext?.fromZone,
    ...((ctx.sourceIdentityCardId ?? destroyedHostForPilot)
      ? { selfIdentityCardId: ctx.sourceIdentityCardId ?? destroyedHostForPilot }
      : {}),
  };
}

function triggerCardId(ctx: EffectExecutionContext): string | undefined {
  return ctx.triggerContext?.cardId ?? ctx.triggerContext?.deployedCardId;
}

function triggerPlayerId(ctx: EffectExecutionContext): string | undefined {
  return ctx.triggerContext?.playerId ?? ctx.triggerContext?.deployedByPlayerId;
}

/**
 * Execute a full CardEffect (condition check + directives).
 * Returns false and skips execution if conditions are not met.
 */
export function executeCardEffect(
  effect: CardEffect,
  ctx: EffectExecutionContext,
  opts: ExecuteCardEffectOptions = {},
): boolean {
  // Destroyed conditions were checked before the recipient left play.
  // Rechecking them against the post-destruction board would forget the
  // destroyed Unit itself (Q432). Direct calls still check all gates.
  const triggeredAtDestruction =
    opts.skipPairLinkRecheck &&
    ctx.triggerContext?.eventType === "unitDestroyed" &&
    effect.activation.timing?.includes("destroyed") &&
    (ctx.triggerContext.cardId === ctx.sourceCardId ||
      ctx.triggerContext.pairedPilotId === ctx.sourceCardId);
  if (!triggeredAtDestruction && effect.activation.conditions?.length) {
    const tgtCtx = buildTargetResolutionContext(
      ctx.G,
      ctx.sourcePlayerId,
      ctx.framework,
      targetResolutionOptions(ctx),
    );
    for (const cond of effect.activation.conditions) {
      const condition = cond as EffectCondition;
      if (
        opts.skipPairLinkRecheck &&
        (condition.type === "duringPair" ||
          condition.type === "duringLink" ||
          condition.type === "selfPairedPilotHasTrait")
      ) {
        continue;
      }
      if (condition.type === "deployedFromZone") {
        if (ctx.triggerContext?.fromZone !== condition.zone) return false;
        continue;
      }
      if (condition.type === "eventCardIsSelf") {
        if (triggerCardId(ctx) !== sourceIdentityCardId(ctx)) return false;
        continue;
      }
      if (condition.type === "eventSourceIsSelf") {
        if (ctx.triggerContext?.eventSourceCardId !== sourceIdentityCardId(ctx)) return false;
        continue;
      }
      if (condition.type === "eventCardMatches") {
        const cardId = triggerCardId(ctx);
        if (!cardId) return false;
        const eventCard = ctx.framework.cards.get(cardId);
        if (!eventCard) return false;
        // Destruction observers are queued while the event card is in play,
        // but resolve after it has moved to trash. Preserve the event card's
        // actual zone so an observer's Unit filter does not incorrectly
        // reapply its normal battle-area default at resolution time.
        const target: TargetFilter = {
          ...condition.target,
          zone: condition.target.zone ?? tgtCtx.getCardZone(eventCard),
        };
        if (!matchesTriggerCard(ctx.triggerContext?.eventType, eventCard, target, tgtCtx))
          return false;
        continue;
      }
      if (condition.type === "eventSourceMatches") {
        if (!ctx.triggerContext?.eventSourceCardId) return false;
        const eventSourceCard = ctx.framework.cards.get(ctx.triggerContext.eventSourceCardId);
        if (!eventSourceCard) return false;
        // Mutual destruction may have moved the damage source to trash (10-1-6-4).
        const target = {
          ...condition.target,
          zone: condition.target.zone ?? tgtCtx.getCardZone(eventSourceCard),
        };
        const matches = evaluateTargetFilter(target, [eventSourceCard], tgtCtx);
        if (matches.length === 0) return false;
        continue;
      }
      if (condition.type === "eventAttackTargetsSelf") {
        const selfId = sourceIdentityCardId(ctx);
        if (
          ctx.triggerContext?.eventType !== "attackDeclared" ||
          selfId === undefined ||
          ctx.triggerContext.attackTargetId !== selfId
        )
          return false;
        continue;
      }
      if (condition.type === "eventAttackTargetsUnit") {
        if (
          ctx.triggerContext?.eventType !== "attackDeclared" ||
          ctx.triggerContext.attackTargetId === undefined ||
          ctx.triggerContext.attackTargetId === "direct"
        ) {
          return false;
        }
        continue;
      }
      if (condition.type === "eventDefeatedCardMatches") {
        const defeatedCardId = ctx.triggerContext?.defeatedCardId;
        if (!defeatedCardId) return false;
        const defeatedCard = ctx.framework.cards.get(defeatedCardId);
        if (!defeatedCard) return false;
        const defeatedPairedPilotId = ctx.triggerContext?.defeatedPairedPilotId;
        const eventCtx = {
          ...tgtCtx,
          getPairedPilotId: (card: RuntimeCard) =>
            card.instanceId === defeatedCardId
              ? (defeatedPairedPilotId as CardInstanceId | undefined)
              : tgtCtx.getPairedPilotId(card),
        };
        const target: TargetFilter = {
          ...condition.target,
          zone: condition.target.zone ?? eventCtx.getCardZone(defeatedCard),
        };
        if (evaluateTargetFilter(target, [defeatedCard], eventCtx).length === 0) return false;
        continue;
      }
      if (condition.type === "eventPlayerIsSelf") {
        if (triggerPlayerId(ctx) !== ctx.sourcePlayerId) return false;
        continue;
      }
      if (condition.type === "eventPlayerIsOpponent") {
        if (triggerPlayerId(ctx) === ctx.sourcePlayerId) return false;
        continue;
      }
      if (condition.type === "eventPaidExResources") {
        const paid = ctx.triggerContext?.paidExResources ?? 0;
        switch (condition.comparison) {
          case "eq":
            if (paid !== condition.count) return false;
            break;
          case "lt":
            if (paid >= condition.count) return false;
            break;
          case "lte":
            if (paid > condition.count) return false;
            break;
          case "gt":
            if (paid <= condition.count) return false;
            break;
          case "gte":
            if (paid < condition.count) return false;
            break;
        }
        continue;
      }
      if (condition.type === "eventDamageSourceIsOpponent") {
        const damagedBy = ctx.triggerContext?.damagedBy;
        if (damagedBy !== undefined) {
          if (damagedBy === ctx.sourcePlayerId) return false;
        } else if (ctx.triggerContext?.playerId === ctx.sourcePlayerId) {
          return false;
        }
        continue;
      }
      if (condition.type === "eventDamageType") {
        if (ctx.triggerContext?.damageType !== condition.damageType) return false;
        continue;
      }
      if (!evaluateCondition(condition, tgtCtx)) {
        return false;
      }
    }
  }

  executeDirectives(effect.directives, { ...ctx, currentEffect: effect });
  return true;
}

function sourceIdentityCardId(ctx: EffectExecutionContext): string | undefined {
  if (ctx.sourceIdentityCardId) return ctx.sourceIdentityCardId;
  if (!ctx.sourceCardId) return undefined;
  const sourceDef = ctx.framework.cards.getDefinition(ctx.sourceCardId) as Card | undefined;
  if (sourceDef?.type !== "pilot") return ctx.sourceCardId;
  return Object.entries(ctx.G.pilotAssignments).find(([, pid]) => pid === ctx.sourceCardId)?.[0];
}

/**
 * Execute an array of Directives, handling conditional branches.
 *
 * `topLevelIndex` is the index into the effect's top-level directive list
 * of the directive currently being evaluated (or, when recursing into a
 * conditional's then/else branches, the index of the enclosing
 * conditional). This matches `findChoiceDirective`'s semantics so
 * `ctx.optionalAnswers` can be keyed by top-level index.
 */
export function executeDirectives(
  directives: readonly Directive[],
  ctx: EffectExecutionContext,
  topLevelIndex?: number,
): boolean {
  // Tracks whether the immediately preceding directive in **this list**
  // actually "resolved" — see `EffectDirective.dependsOnPrevious` docs for
  // per-action-kind definition. States:
  //   - `null` = no prior directive at this list level.
  //   - `"conditional"` = prior was a conditional branch (dependency across
  //     conditional branches is intentionally not modelled).
  //   - `true` = prior resolved (ran + produced effect).
  //   - `false` = prior did not resolve (optional declined, or targeted
  //     action found no legal targets).
  //
  // Returns the final `prevResolved` value normalised to a boolean: empty
  // list / final-conditional both map to `true` (vacuous resolution, no
  // dependent directive should skip on them); explicit `false` means the
  // last meaningful directive failed to resolve. Used by the chooseOne
  // dispatch below to propagate inner-branch resolution outward, so a
  // following `dependsOnPrevious` directive sees the real result of the
  // chosen branch (e.g. its inner optional was declined, or its targeted
  // action found no legal target) rather than always-`true`.
  let prevResolved: "conditional" | boolean | null = null;
  for (let i = 0; i < directives.length; i++) {
    const directive = directives[i]!;
    const idx = topLevelIndex ?? i;
    if (isConditionalDirective(directive)) {
      const tgtCtx = buildTargetResolutionContext(
        ctx.G,
        ctx.sourcePlayerId,
        ctx.framework,
        targetResolutionOptions(ctx),
      );
      const condMet = evaluateCondition(directive.condition as EffectCondition, tgtCtx);
      if (condMet) {
        executeDirectives(directive.thenDirectives, ctx, idx);
      } else if (directive.elseDirectives) {
        executeDirectives(directive.elseDirectives, ctx, idx);
      }
      // Conditional branches don't carry "resolved" state across siblings.
      prevResolved = "conditional";
    } else if (isChooseOneDirective(directive)) {
      // Modal "do A or B" — pick the option the controller selected (or
      // option 0 by default for triggered/burst auto-drain). Out-of-range
      // answers fall back to 0 rather than crashing a live game.
      const answer = ctx.chooseOneAnswers?.[idx];
      const optionIdx =
        typeof answer === "number" && answer >= 0 && answer < directive.options.length ? answer : 0;
      const option = directive.options[optionIdx];
      // Propagate the inner branch's actual resolved state — if the
      // chosen option's last directive declined an optional or had no
      // legal target, a following `dependsOnPrevious` directive at this
      // list level should skip. Falls back to `false` when no option
      // matched (defensive — clamp above ensures `option` is defined).
      prevResolved = option ? executeDirectives(option.directives, ctx, idx) : false;
    } else {
      const effDirective = directive as EffectDirective;

      // `dependsOnPrevious` ("If you do, ...") — rule-less card-text
      // connective encoded on the directive. Skip when the immediately
      // preceding directive did not resolve. When there's no prior
      // directive (or prior was a conditional), fall through + warn so
      // card-data bugs remain visible.
      if (effDirective.dependsOnPrevious) {
        if (prevResolved === false) {
          // Preceding did not resolve — skip this dependent directive.
          // Don't touch the tracker: chained "If you do"s at the same
          // list level all skip together if the original didn't resolve.
          continue;
        }
        if (prevResolved === null || prevResolved === "conditional") {
          // Card-data bug: `dependsOnPrevious` without a resolvable
          // predecessor. Fall through and execute, but warn so data
          // owners can fix it. Use console.warn rather than throwing so
          // a malformed card doesn't crash a live game.
          // eslint-disable-next-line no-console
          console.warn(
            `[executor] directive has dependsOnPrevious but no resolvable predecessor (sourceCardId=${String(
              ctx.sourceCardId,
            )})`,
          );
        }
      }

      // Optional directives ("you may") — rule 10-1-3. Respect the
      // controller's answer if one was supplied via ctx.optionalAnswers;
      // otherwise default to running the directive (pre-PR-F.2 behaviour).
      if (effDirective.optional) {
        const answer = ctx.optionalAnswers?.[idx];
        if (
          answer === false ||
          !preflightResolved(effDirective.action, ctx) ||
          !dependentDirectiveChainCanResolve(directives, i, ctx)
        ) {
          prevResolved = false;
          continue;
        }
        // Preflight targeted-resolution BEFORE execution so we can
        // record whether the action produced an effect. Executing even
        // when the target set is empty is preserved for parity with
        // pre-change behaviour (handlers no-op on empty lists); the
        // preflight probe is read-only.
        let resolved = false;
        try {
          ctx.currentDirectiveIndex = idx;
          resolved = preflightResolved(effDirective.action, ctx);
          executeAction(effDirective.action, ctx);
        } finally {
          ctx.currentDirectiveIndex = undefined;
        }
        if (ctx.framework.state.status.gameEnded) return false;
        prevResolved = resolved;
        continue;
      }

      let resolved = false;
      try {
        ctx.currentDirectiveIndex = idx;
        resolved = preflightResolved(effDirective.action, ctx);
        executeAction(effDirective.action, ctx);
      } finally {
        ctx.currentDirectiveIndex = undefined;
      }
      if (ctx.framework.state.status.gameEnded) return false;
      prevResolved = resolved;
    }
  }
  // Normalise to boolean for the chooseOne dispatch path. `null` (empty
  // list) and `"conditional"` (final was a conditional branch) both map
  // to `true` — neither warrants skipping a dependent directive.
  return prevResolved !== false;
}

function dependentDirectiveChainCanResolve(
  directives: readonly Directive[],
  optionalIndex: number,
  ctx: EffectExecutionContext,
): boolean {
  for (let i = optionalIndex + 1; i < directives.length; i++) {
    const directive = directives[i]!;
    if (isConditionalDirective(directive) || isChooseOneDirective(directive)) break;
    const effectDirective = directive as EffectDirective;
    if (!effectDirective.dependsOnPrevious) break;
    if (!preflightResolved(effectDirective.action, ctx)) return false;
  }
  return true;
}

/**
 * Pre-flight read-only check: did this action's target filter find ≥1
 * legal candidate? Used to compute the "resolved" state that a following
 * `dependsOnPrevious` directive gates on. Non-targeted actions always
 * report resolved. The probe is read-only — it never mutates state, and
 * is called in addition to (not instead of) the handler dispatch, so
 * existing handler semantics are unchanged.
 */
function preflightResolved(action: EffectAction, ctx: EffectExecutionContext): boolean {
  const tgtCtx = buildTargetResolutionContext(
    ctx.G,
    ctx.sourcePlayerId,
    ctx.framework,
    targetResolutionOptions(ctx),
  );
  if (
    action.action === "pairSourceFromZone" &&
    (!ctx.sourceCardId ||
      ctx.framework.cards.getZone(ctx.sourceCardId)?.split(":")[0] !== action.requiredZone)
  ) {
    return false;
  }
  switch (action.action) {
    case "resolveThenQueue":
      // The continuation is valid only when its prerequisite action can
      // actually resolve. This matters especially for optional sequences:
      // if the first target pool is empty, treating the unanswerable option
      // as accepted would enqueue a later prompt without paying its printed
      // prerequisite. A missing prerequisite intentionally stages a new
      // interaction window after a modal choice.
      return action.first ? preflightResolved(action.first, ctx) : true;
    case "dealDamageEventSource":
      return eventSourceMatches(action.sourceFilter, ctx, tgtCtx);
    case "dealDamageToFirstOpponentShield":
      return (
        tgtCtx.getCardsInZone(tgtCtx.opponentPlayerId, "baseSection").length > 0 ||
        tgtCtx.getCardsInZone(tgtCtx.opponentPlayerId, "shieldArea").length > 0
      );
    case "recoverHPEventCard":
      return eventCardMatches(action.sourceFilter, ctx, tgtCtx);
    case "grantKeywordEventCard":
      return eventCardMatches(action.sourceFilter, ctx, tgtCtx);
    case "grantKeywordEventSource":
      return eventSourceMatches(action.sourceFilter, ctx, tgtCtx);
    case "destroyEventCard": {
      // CR 4-1-5. A Unit already defeated by the hit is a new card in
      // trash. The later damage trigger must not destroy it a second time.
      const id = ctx.triggerContext?.cardId;
      return Boolean(id && ctx.framework.cards.getZone(id)?.split(":")[0] === "battleArea");
    }
    case "exileSelf":
      return Boolean(ctx.sourceCardId);
    case "returnPairedPilotToHand": {
      const pairedId =
        ctx.triggerContext?.pairedPilotId ??
        (ctx.sourceCardId ? ctx.G.pilotAssignments[ctx.sourceCardId] : undefined);
      if (!pairedId) return false;
      const definition = ctx.framework.cards.getDefinition(pairedId) as Card | undefined;
      return !action.color || definition?.color === action.color;
    }
    case "returnPairedCardToDeck":
      return Boolean(
        ctx.triggerContext?.pairedPilotId ??
        (ctx.sourceCardId ? ctx.G.pilotAssignments[ctx.sourceCardId] : undefined),
      );
    case "payResources":
      return getAvailableResources(ctx.sourcePlayerId, ctx.G, ctx.framework) >= action.count;
    case "dealDamage":
    case "dealDamageByTargetKeyword":
    case "dealDamageThenDrawIfDestroyed":
    case "dealDamageByCount":
    case "dealDamageBySourceStat":
    case "restThenDamageByChosenUnitLevel":
    case "dealDamageAll":
    case "drawIfTargetMatches":
    case "discardChosen":
    case "copyKeywordEffects":
    case "recoverHP":
    case "rest":
    case "setActive":
    case "destroy":
    case "exile":
    case "returnToHand":
    case "returnToDeck":
    case "placeInTrash":
    case "deploy":
    case "changeAttackTarget":
    case "deployMatchingToken":
    case "addFromTrash":
    case "addFromTrashThenDiscard":
    case "statModifierByCount":
    case "statModifierByUniqueNameCount": {
      const target =
        action.action === "restThenDamageByChosenUnitLevel"
          ? action.referenceTarget
          : action.action === "addFromTrash" || action.action === "addFromTrashThenDiscard"
            ? { ...action.target, zone: "trash" as const }
            : action.action === "copyKeywordEffects"
              ? action.source
              : action.target;
      const targets = resolveActionTargets(target, ctx, tgtCtx);
      const min = requiredResolvedTargetCount(target);
      if (action.action === "changeAttackTarget") {
        const combat = ctx.G.turnMetadata.pendingCombat;
        const attackerOwner = combat?.attackerId
          ? ctx.framework.cards.getOwner(combat.attackerId)
          : undefined;
        return (
          targets.length >= min &&
          attackerOwner !== undefined &&
          attackerOwner !== ctx.sourcePlayerId
        );
      }
      return targets.length >= min;
    }
    case "preventStatReduction": {
      // Must match `handlePreventiveAction`'s routing through
      // resolveActionTargets so the "resolved" probe honours chosenTargets
      // + count clamp, matching what execution actually applies.
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      const min = requiredResolvedTargetCount(action.target);
      return targets.length >= min;
    }
    case "grantKeyword":
    case "grantTrait":
    case "statModifier":
    case "statModifierByEventPaidCost":
    case "pairPilot":
    case "pairSourceFromZone":
    case "pairEventCardAsPilot":
    case "preventDamage":
    case "reduceNextDamage":
    case "redirectBattleDamage":
    case "preventDestroy":
    case "preventActive":
    case "cantAttack":
    case "allowAttackDeployedThisTurn": {
      // Must match the handlers' routing (all five route through
      // resolveActionTargets in the dispatcher / handlePreventiveAction)
      // so the "resolved" probe doesn't drift from what's actually
      // applied. resolveActionTargets intersects any `chosenTargets` and
      // clamps by `count`, so a stale chosenTargets entry that filters
      // to the empty set reports `not resolved` — matching execution
      // semantics and preventing a `dependsOnPrevious` follower from
      // running spuriously.
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      const min = requiredResolvedTargetCount(action.target);
      return targets.length >= min;
    }
    case "chooseAttackTarget": {
      // Must match `handlePreventiveAction`'s routing through
      // resolveActionTargets so the "resolved" probe honours chosenTargets
      // + count clamp on the `unit` filter, matching execution.
      const targets = resolveActionTargets(action.unit, ctx, tgtCtx);
      const min = requiredResolvedTargetCount(action.unit);
      return targets.length >= min;
    }
    case "forceAttackTarget": {
      const targets = resolveActionTargets(action.attackTarget, ctx, tgtCtx);
      const min = requiredResolvedTargetCount(action.attackTarget);
      return targets.length >= min;
    }
    case "discard": {
      const handCards = tgtCtx.getCardsInZone(ctx.sourcePlayerId as PlayerId, "hand");
      if (!action.filter) return handCards.length >= action.count;
      const eligibleCards = evaluateTargetFilter(
        { ...action.filter, owner: "friendly", zone: "hand" },
        handCards,
        tgtCtx,
      );
      return eligibleCards.length >= action.count;
    }
    case "millDeckThenDamageIfTrait":
    case "millDeckThenDamageByTraitCount":
    case "millDeckThenStatModifierIfTrait":
      // The mill itself always resolves. Any conditional target choice is
      // published only after the milled cards are visible in trash.
      return true;
    // Non-targeted / always-resolve actions.
    default:
      return true;
  }
}

function requiredResolvedTargetCount(filter: TargetFilter): number {
  const { min } = getFilterCountBounds(filter);
  return min > 0 ? min : 1;
}

// =============================================================================
// Action Dispatcher
// =============================================================================

/**
 * Resolve targets for an action's target filter, honoring any user-chosen
 * targets carried on the EffectExecutionContext.
 *
 * When `ctx.chosenTargets` is set, we return the intersection of the
 * player-chosen IDs with the candidates produced by the filter. This lets a
 * player pick a specific subset instead of the executor auto-picking every
 * match (which violated rules 10-1-8-1-1 and the semantics of "Choose N").
 */
function resolveActionTargets(
  filter: import("@tcg/gundam-types").TargetFilter,
  ctx: EffectExecutionContext,
  tgtCtx: ReturnType<typeof buildTargetResolutionContext>,
): ReturnType<typeof evaluateTargetFilter> {
  const candidates = evaluateTargetFilter(filter, gatherAllCards(tgtCtx), tgtCtx);
  const chosenTargets =
    ctx.currentDirectiveIndex === undefined
      ? ctx.chosenTargets
      : (ctx.chosenTargetsByDirective?.[ctx.currentDirectiveIndex] ?? ctx.chosenTargets);
  // Rule 10-3-3 (PR F.4): honour the filter's `count`. The pre-F.4
  // executor returned every matching candidate, which silently violated
  // effects like "Choose 1 enemy Unit" — they applied to every enemy
  // unit instead of 1. Apply the count clamp in both paths:
  //
  // - No chosenTargets: pick a deterministic subset — first N in
  //   enumeration order. Used by triggered / burst that can't halt
  //   (inline drain in lifecycle hooks; see findChoiceDirective).
  // - With chosenTargets: intersect with candidates (drops stale IDs
  //   from state mutations since play-time validation), then clamp.
  //   Defense-in-depth — resolveEffect.validate enforces count on
  //   user-supplied targets, but a play-time committer shouldn't be
  //   able to over-apply either.
  if (chosenTargets === undefined || filter.owner === "self" || filter.count === "all") {
    // `owner: "self"` targets are never player-chosen — they resolve
    // uniquely to the source card. Intersecting with `chosenTargets`
    // (which carries the enemy-unit targets for a *different* directive
    // on the same effect) would incorrectly produce an empty set and
    // silently skip the action. Bypass the intersection for self-targets.
    // Likewise, `count: "all"` targets are not player-selected; they
    // intentionally apply to every legal candidate after any previous
    // chosen directive has resolved.
    return candidates.slice(0, getFilterCountBounds(filter, tgtCtx).max);
  }
  const candidateSet = new Set<string>(candidates as readonly string[]);
  const intersected = chosenTargets.filter((id) => candidateSet.has(id)) as typeof candidates;
  return intersected.slice(0, getFilterCountBounds(filter, tgtCtx).max);
}

function enqueueFollowUpEffect(
  ctx: EffectExecutionContext,
  effect: CardEffect,
  opts: {
    resolutionOrderSelected?: boolean;
    controllerId?: string;
    choiceCandidateSet?: PendingEffect["choiceCandidateSet"];
  } = {},
): void {
  const pendingEffect = {
    id: nextPendingEffectId(ctx.G),
    controllerId: opts.controllerId ?? ctx.sourcePlayerId,
    effectOriginPlayerId: ctx.effectOriginPlayerId ?? ctx.sourcePlayerId,
    sourceCardId: ctx.sourceCardId ?? "__effect__",
    effect,
    choiceCandidateSet: opts.choiceCandidateSet,
    effectIndex: -1,
    kind: "triggered" as const,
    resolutionOrderSelected: opts.resolutionOrderSelected,
    postActions: ctx.postActions,
    commandActivationOrigin: ctx.commandActivationOrigin,
    afterResolutionEffect: ctx.afterResolutionEffect,
  };
  const tgtCtx = buildTargetResolutionContext(
    ctx.G,
    pendingEffect.controllerId,
    ctx.framework,
    targetResolutionOptions(ctx),
  );
  if (!firstSegmentActivationGateSatisfied(effect.directives, tgtCtx)) return;
  const resolution = evaluateLegalTargets(pendingEffect, ctx.G, ctx.framework);
  if (resolution && !requiredTargetAssignmentExists(resolution.groups)) return;

  enqueuePendingEffect(ctx.G, pendingEffect, ctx.framework, { preempt: true });
  if (ctx.postActions && ctx.postActions.length > 0) {
    ctx.postActionState ??= {};
    ctx.postActionState.deferredToFollowUp = true;
  }
}

/**
 * Queue the printed continuation that begins only after the primary effect's
 * lifecycle cleanup. Unlike `resolveThenQueue`, this deliberately does not
 * inherit `postActions`: callers invoke it after those actions have already
 * moved a played Command to trash and emitted its completion event.
 */
export function enqueueAfterResolutionEffect(ctx: EffectExecutionContext): void {
  const effect = ctx.afterResolutionEffect;
  if (!effect) return;
  const pendingEffect: PendingEffect = {
    id: nextPendingEffectId(ctx.G),
    controllerId: ctx.sourcePlayerId,
    effectOriginPlayerId: ctx.effectOriginPlayerId ?? ctx.sourcePlayerId,
    sourceCardId: ctx.sourceCardId ?? "__effect__",
    sourceIdentityCardId: ctx.sourceIdentityCardId,
    commandActivationOrigin: ctx.commandActivationOrigin,
    effect,
    effectIndex: -1,
    kind: "triggered",
    resolutionOrderSelected: true,
  };
  const tgtCtx = buildTargetResolutionContext(
    ctx.G,
    pendingEffect.controllerId,
    ctx.framework,
    targetResolutionOptions(ctx),
  );
  if (!firstSegmentActivationGateSatisfied(effect.directives, tgtCtx)) return;
  const resolution = evaluateLegalTargets(pendingEffect, ctx.G, ctx.framework);
  if (resolution && !requiredTargetAssignmentExists(resolution.groups)) return;
  enqueuePendingEffect(ctx.G, pendingEffect, ctx.framework, { preempt: true });
}

function enqueueTargetedFollowUp(
  ctx: EffectExecutionContext,
  action: EffectAction,
  prompt: string,
  opts: { choiceCandidateSet?: PendingEffect["choiceCandidateSet"] } = {},
): void {
  enqueueFollowUpEffect(
    ctx,
    {
      type: "triggered",
      activation: { timing: [] },
      directives: [{ action }],
      sourceText: prompt,
    },
    opts,
  );
}

function enqueueDiscardChoice(
  ctx: EffectExecutionContext,
  count: number,
  activateDiscardedCommand?: { trait: string; timing: "main" | "action" },
): void {
  const discardTarget: TargetFilter = {
    owner: "friendly",
    zone: "hand",
    count,
  };
  enqueueTargetedFollowUp(
    ctx,
    {
      action: "discardChosen",
      target: discardTarget,
      ...(activateDiscardedCommand ? { activateDiscardedCommand } : {}),
    },
    count === 1
      ? "Choose a card from your hand to discard."
      : `Choose ${count} cards from your hand to discard.`,
  );
}

function recordOpponentDiscardByEffect(
  discardedCardIds: readonly string[],
  ctx: EffectExecutionContext,
): void {
  const originPlayerId = ctx.effectOriginPlayerId ?? ctx.sourcePlayerId;
  // Opponent-controlled discard choices are represented by queueEffectForOpponent,
  // which preserves the originating player while switching sourcePlayerId.
  if (discardedCardIds.length === 0 || originPlayerId === ctx.sourcePlayerId) return;
  const origins = (ctx.G.turnMetadata.opponentDiscardEffectOriginPlayerIds ??= []);
  if (!origins.includes(originPlayerId)) origins.push(originPlayerId);
}

function executeAction(action: EffectAction, ctx: EffectExecutionContext): void {
  const tgtCtx = buildTargetResolutionContext(
    ctx.G,
    ctx.sourcePlayerId,
    ctx.framework,
    targetResolutionOptions(ctx),
  );

  switch (action.action) {
    // ── Resource ────────────────────────────────────────────────────────────
    case "draw":
      drawByEffect(action.count, ctx.sourcePlayerId, ctx);
      break;

    case "drawEventDestroyer": {
      const destroyerId = ctx.triggerContext?.destroyedBy;
      if (destroyerId) drawByEffect(action.count, destroyerId, ctx);
      break;
    }

    case "drawIfTargetMatches": {
      const targets =
        ctx.previousResolvedTargets !== undefined
          ? ctx.previousResolvedTargets.filter((id) => {
              const card = ctx.framework.cards.get(id);
              if (!card) return false;
              return evaluateTargetFilter(action.target, [card], tgtCtx).length > 0;
            })
          : resolveActionTargets(action.target, ctx, tgtCtx);
      if (targets.length >= requiredResolvedTargetCount(action.target)) {
        drawByEffect(action.count, ctx.sourcePlayerId, ctx);
      }
      break;
    }

    case "drawAll":
      for (const playerId of Object.keys(ctx.G.players)) {
        drawByEffect(action.count, playerId, ctx);
        if (ctx.framework.state.status.gameEnded) break;
      }
      break;

    case "drawThenDiscard": {
      drawByEffect(action.drawCount, ctx.sourcePlayerId, ctx);
      if (ctx.framework.state.status.gameEnded) break;
      enqueueDiscardChoice(ctx, action.discardCount, action.activateDiscardedCommand);
      break;
    }

    case "drawThenDiscardByOpponentCount": {
      const count = ctx.framework.state.playerIds.filter(
        (playerId) => String(playerId) !== ctx.sourcePlayerId,
      ).length;
      if (count <= 0) break;
      drawByEffect(count, ctx.sourcePlayerId, ctx);
      if (ctx.framework.state.status.gameEnded) break;
      enqueueDiscardChoice(ctx, count);
      break;
    }

    case "resolveThenQueue": {
      const prerequisiteResolved = action.first ? preflightResolved(action.first, ctx) : true;
      const previousGeneration = ctx.G.pendingEffectCurrentPriorityGeneration;
      const reserveGeneration = () => {
        const next = (ctx.G.eventCounters.pendingEffectPriorityGeneration ?? 0) + 1;
        ctx.G.eventCounters.pendingEffectPriorityGeneration = next;
        return next;
      };
      // The continuation belongs to the currently resolving wave. Anything
      // the prerequisite itself enqueues is a child of that continuation and
      // must settle first. Give those nested choices a newer generation, then
      // restore the continuation's generation before enqueueing it. This also
      // keeps the continuation ahead of unrelated entries from older waves.
      const followUpGeneration = previousGeneration ?? reserveGeneration();
      const prerequisiteGeneration = reserveGeneration();
      try {
        if (action.first) {
          ctx.G.pendingEffectCurrentPriorityGeneration = prerequisiteGeneration;
          executeAction(action.first, ctx);
        }
        ctx.G.pendingEffectCurrentPriorityGeneration = followUpGeneration;
        if (ctx.framework.state.status.gameEnded) break;
        // Mandatory effects still perform as much as possible (rule 10-1-3),
        // but an incomplete prerequisite cannot unlock the staged "If you
        // do" continuation (rule 5-20-1).
        if (!prerequisiteResolved) break;
        if (
          action.first?.action === "destroy" &&
          action.first.target.cardType === "unit" &&
          !ctx.destroyedUnitOwners?.length
        )
          break;
        if (action.condition) {
          const updatedTargetContext = buildTargetResolutionContext(
            ctx.G,
            ctx.sourcePlayerId,
            ctx.framework,
            targetResolutionOptions(ctx),
          );
          if (!evaluateCondition(action.condition, updatedTargetContext)) break;
        }
        enqueueFollowUpEffect(ctx, action.followUp, { resolutionOrderSelected: true });
      } finally {
        ctx.G.pendingEffectCurrentPriorityGeneration = previousGeneration;
      }
      break;
    }

    case "queueEffectForOpponent":
      enqueueFollowUpEffect(ctx, action.effect, {
        controllerId: tgtCtx.opponentPlayerId as string,
      });
      break;

    case "queueEffectForPlayers": {
      const playerIds = (ctx.framework.state.playerIds as readonly string[]).filter(
        (playerId) => action.scope === "all" || playerId !== ctx.sourcePlayerId,
      );
      // Queue in reverse because follow-up effects preempt the current queue.
      for (const playerId of [...playerIds].reverse()) {
        enqueueFollowUpEffect(ctx, action.effect, { controllerId: playerId });
      }
      break;
    }

    case "createDelayedTrigger":
      {
        const eventCardIds = action.target
          ? (resolveActionTargets(action.target, ctx, tgtCtx) as string[])
          : undefined;
        const eventSourceIds = action.eventSourceFilter
          ? (resolveActionTargets(action.eventSourceFilter, ctx, tgtCtx) as string[])
          : undefined;
        ctx.G.continuousEffects.push({
          id: `delayed_${ctx.G.continuousEffects.length + 1}_${ctx.framework.state.status.turn}`,
          sourceId: ctx.sourceCardId ?? "",
          targetId: ctx.sourcePlayerId,
          payload: {
            kind: "delayed-trigger",
            eventType: action.eventType,
            additionalEventTypes: action.additionalEventTypes,
            eventDamageType: action.eventDamageType,
            oncePerSimultaneousGroup: action.oncePerSimultaneousGroup,
            eventCardIds,
            eventCardFilter: action.eventCardFilter,
            eventSourceFilter: action.eventSourceFilter,
            eventSourceIds,
            effect: action.effect,
          },
          duration: mapDuration(action.duration),
          createdAtTurn: ctx.framework.state.status.turn,
        });
      }
      break;

    case "payResources":
      if (getAvailableResources(ctx.sourcePlayerId, ctx.G, ctx.framework) >= action.count) {
        const paid = payEffectCost(
          { payResources: action.count },
          ctx.sourceCardId ?? "",
          ctx.sourcePlayerId,
          ctx.G,
          ctx.framework,
        );
        if (ctx.sourceCardId) {
          recordUnitEffectPayment(
            ctx.G,
            ctx.framework,
            ctx.sourceCardId,
            ctx.sourcePlayerId,
            paid.regularCount + paid.exRemovedCount,
          );
        }
      }
      break;

    case "discard": {
      const discardTarget: TargetFilter = {
        ...action.filter,
        owner: "friendly",
        zone: "hand",
        count: action.count,
      };
      const targets = resolveActionTargets(discardTarget, ctx, tgtCtx) as readonly string[];
      handleChosenDiscardAction(targets, ctx.sourcePlayerId, ctx.framework);
      recordOpponentDiscardByEffect(targets, ctx);
      break;
    }

    case "discardChosen": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx) as readonly string[];
      handleChosenDiscardAction(targets, ctx.sourcePlayerId, ctx.framework);
      recordOpponentDiscardByEffect(targets, ctx);
      if (action.activateDiscardedCommand) {
        for (const cardId of targets) {
          const definition = ctx.framework.cards.getDefinition(cardId) as Card | undefined;
          if (
            definition?.type !== "command" ||
            !definition.traits.some(
              (trait) =>
                trait.toLowerCase() === action.activateDiscardedCommand!.trait.toLowerCase(),
            )
          ) {
            continue;
          }
          enqueuePendingEffect(
            ctx.G,
            {
              id: nextPendingEffectId(ctx.G),
              controllerId: ctx.sourcePlayerId,
              sourceCardId: cardId as CardInstanceId,
              effect: {
                type: "triggered",
                activation: { timing: [] },
                directives: [
                  {
                    action: {
                      action: "activateTiming",
                      timing: action.activateDiscardedCommand.timing,
                    },
                    optional: true,
                  },
                ],
                sourceText: `You may activate the discarded (${action.activateDiscardedCommand.trait}) Command card's ${action.activateDiscardedCommand.timing}.`,
              },
              effectIndex: -1,
              kind: "triggered",
            },
            ctx.framework,
            { preempt: true },
          );
        }
      }
      break;
    }

    case "millDeck": {
      // Resolve which player's deck to mill. `self`/`friendly` → source
      // controller; `opponent` → the opposing player; `any` falls back to
      // self (no printed card uses `any` for mill — see type docs).
      const millPlayerId =
        action.owner === "opponent" ? (tgtCtx.opponentPlayerId as string) : ctx.sourcePlayerId;
      const moved = millDeckAndRecordMoves(action.count, millPlayerId, ctx);
      const branch = action.ifMilledTrait;
      if (branch && !ctx.framework.state.status.gameEnded) {
        const trait = branch.trait.toLowerCase();
        if (
          moved.some((id) => {
            const def = ctx.framework.cards.getDefinition(id) as Card | undefined;
            return def?.traits.some((t) => t.toLowerCase() === trait);
          })
        )
          enqueueFollowUpEffect(ctx, branch.followUp, { resolutionOrderSelected: true });
      }
      break;
    }

    case "millDeckThenAddToHand": {
      const milledIds = millDeckAndRecordMoves(action.count, ctx.sourcePlayerId, ctx);
      if (ctx.framework.state.status.gameEnded) break;
      const eligibleIds = milledIds.filter((cardId) => {
        const card = ctx.framework.cards.get(cardId);
        return card !== undefined && evaluateTargetFilter(action.target, [card], tgtCtx).length > 0;
      });
      if (eligibleIds.length === 0) break;
      enqueueTargetedFollowUp(
        ctx,
        {
          action: "returnToHand",
          target: {
            ...action.target,
            zone: "trash",
            count: 1,
            instanceIds: eligibleIds,
          },
        },
        "Choose a card placed from your deck to add to your hand.",
        {
          choiceCandidateSet: {
            kind: "temporary",
            zone: "trash",
            cardIds: milledIds,
          },
        },
      );
      break;
    }

    case "millDeckThenDrawIfTrait": {
      const milledIds = millDeckAndRecordMoves(action.count, ctx.sourcePlayerId, ctx);
      let matchedTrait = false;
      for (const cardId of milledIds) {
        const def = ctx.framework.cards.getDefinition(cardId) as Card | undefined;
        if (def?.traits.some((trait) => trait.toLowerCase() === action.trait.toLowerCase())) {
          matchedTrait = true;
        }
      }
      if (ctx.framework.state.status.gameEnded) break;
      if (matchedTrait) {
        drawByEffect(action.drawCount, ctx.sourcePlayerId, ctx);
      }
      break;
    }

    case "millDeckThenDamageIfTrait": {
      const millPlayerId =
        action.owner === "opponent" ? (tgtCtx.opponentPlayerId as string) : ctx.sourcePlayerId;
      const milledIds = millDeckAndRecordMoves(action.count, millPlayerId, ctx);
      if (ctx.framework.state.status.gameEnded) break;
      const traits = Array.isArray(action.traits) ? action.traits : [action.traits];
      const matchedTrait = milledIds.some((cardId) => {
        const def = ctx.framework.cards.getDefinition(cardId) as Card | undefined;
        return traits.some((trait) =>
          def?.traits.some((cardTrait) => cardTrait.toLowerCase() === trait.toLowerCase()),
        );
      });
      if (matchedTrait) {
        enqueueTargetedFollowUp(
          ctx,
          { action: "dealDamage", amount: action.damage, target: action.target },
          ctx.currentEffect?.sourceText ?? "Choose a Unit to receive damage.",
        );
      }
      break;
    }

    case "millDeckThenDamageByTraitCount": {
      const millPlayerId =
        action.owner === "opponent" ? (tgtCtx.opponentPlayerId as string) : ctx.sourcePlayerId;
      const milledIds = millDeckAndRecordMoves(action.count, millPlayerId, ctx);
      if (ctx.framework.state.status.gameEnded) break;
      const traits = Array.isArray(action.traits) ? action.traits : [action.traits];
      const matchedCount = milledIds.filter((cardId) => {
        const def = ctx.framework.cards.getDefinition(cardId) as Card | undefined;
        return traits.some((trait) =>
          def?.traits.some((cardTrait) => cardTrait.toLowerCase() === trait.toLowerCase()),
        );
      }).length;
      if (matchedCount > 0) {
        enqueueTargetedFollowUp(
          ctx,
          { action: "dealDamage", amount: matchedCount, target: action.target },
          ctx.currentEffect?.sourceText ?? "Choose a Unit to receive damage.",
        );
      }
      break;
    }

    case "millDeckThenStatModifierIfTrait": {
      const millPlayerId =
        action.owner === "opponent" ? (tgtCtx.opponentPlayerId as string) : ctx.sourcePlayerId;
      const milledIds = millDeckAndRecordMoves(action.count, millPlayerId, ctx);
      if (ctx.framework.state.status.gameEnded) break;
      const traits = Array.isArray(action.traits) ? action.traits : [action.traits];
      const matchedTrait = milledIds.some((cardId) => {
        const def = ctx.framework.cards.getDefinition(cardId) as Card | undefined;
        return traits.some((trait) =>
          def?.traits.some((cardTrait) => cardTrait.toLowerCase() === trait.toLowerCase()),
        );
      });
      if (matchedTrait) {
        enqueueTargetedFollowUp(
          ctx,
          {
            action: "statModifier",
            stat: action.stat,
            amount: action.amount,
            duration: action.duration,
            target: action.target,
          },
          ctx.currentEffect?.sourceText ?? "Choose a Unit for this modifier.",
        );
      }
      break;
    }

    case "millDeckThenStatModifierIfLevel": {
      const millPlayerId =
        action.owner === "opponent" ? (tgtCtx.opponentPlayerId as string) : ctx.sourcePlayerId;
      const milledIds = millDeckAndRecordMoves(action.count, millPlayerId, ctx);
      if (ctx.framework.state.status.gameEnded) break;
      const matched = milledIds.some((cardId) => {
        const def = ctx.framework.cards.getDefinition(cardId) as Card | undefined;
        return (def?.level ?? -Infinity) >= action.minLevel;
      });
      if (matched) {
        enqueueTargetedFollowUp(
          ctx,
          {
            action: "statModifier",
            stat: action.stat,
            amount: action.amount,
            duration: action.duration,
            target: action.target,
          },
          ctx.currentEffect?.sourceText ?? "Choose a Unit for this modifier.",
        );
      }
      break;
    }

    // ── Damage / status ─────────────────────────────────────────────────────
    case "dealDamage":
    case "dealDamageThenDrawIfDestroyed":
    case "dealDamageByCount":
    case "dealDamageBySourceStat":
    case "dealDamageAll": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      const amount =
        action.action === "dealDamageByCount"
          ? action.countPreviousResolvedTargets
            ? (ctx.previousResolvedTargets?.length ?? 0)
            : evaluateTargetFilter(action.countFilter, gatherAllCards(tgtCtx), tgtCtx).length
          : action.action === "dealDamageBySourceStat"
            ? sourceStatDamageAmount(action, ctx)
            : action.amount;
      const targetZonesBefore =
        action.action === "dealDamageThenDrawIfDestroyed"
          ? new Map(
              targets.map((targetId) => [
                targetId,
                ctx.framework.zones.getCardZone(targetId as string)?.split(":")[0],
              ]),
            )
          : undefined;
      handleDealDamageAction(targets, amount, ctx);
      if (action.action === "dealDamageThenDrawIfDestroyed") {
        const destroyedAny = targets.some((targetId) => {
          const beforeZone = targetZonesBefore?.get(targetId);
          const afterZone = ctx.framework.zones.getCardZone(targetId as string)?.split(":")[0];
          return beforeZone === "battleArea" && afterZone === "trash";
        });
        if (destroyedAny) {
          drawByEffect(action.drawCount, ctx.sourcePlayerId, ctx);
        }
      }
      break;
    }

    case "dealDamageByTargetKeyword": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      for (const targetId of targets) {
        const amount = hasKeyword(
          targetId as string,
          action.keyword,
          ctx.G,
          ctx.framework.cards,
          ctx.framework,
        )
          ? action.keywordAmount
          : action.amount;
        handleDealDamageAction([targetId], amount, ctx);
      }
      break;
    }

    case "restThenDamageByChosenUnitLevel": {
      const referenceIds = resolveActionTargets(action.referenceTarget, ctx, tgtCtx);
      ctx.previousResolvedTargets = referenceIds;
      const referenceCard = referenceIds[0]
        ? tgtCtx.getCardById(referenceIds[0] as CardInstanceId)
        : undefined;
      if (!referenceCard) break;

      handleRestAction(referenceIds, ctx);
      const referenceLevel = tgtCtx.getCardLevel(referenceCard);
      enqueueTargetedFollowUp(
        ctx,
        {
          action: "dealDamage",
          amount: action.amount,
          target: {
            ...action.target,
            attributeFilters: [
              ...(action.target.attributeFilters ?? []),
              { attribute: "level", comparison: "lte", value: referenceLevel },
            ],
          },
        },
        ctx.currentEffect?.sourceText ??
          "Choose an enemy Unit whose level is no higher than the rested Unit.",
      );
      break;
    }

    case "dealDamageEventSource": {
      if (eventSourceMatches(action.sourceFilter, ctx, tgtCtx)) {
        handleDealDamageAction(
          [ctx.triggerContext!.eventSourceCardId! as CardInstanceId],
          action.amount,
          ctx,
        );
      }
      break;
    }

    case "dealDamageToFirstOpponentShield": {
      const opponentId = tgtCtx.opponentPlayerId as string;
      const firstCard =
        ctx.framework.zones.getCards({ zone: "baseSection", playerId: opponentId })[0] ??
        ctx.framework.zones.getCards({ zone: "shieldArea", playerId: opponentId })[0];
      if (firstCard) {
        handleDealDamageAction([firstCard as CardInstanceId], action.amount, ctx);
      }
      break;
    }

    case "destroyTopOpponentShields": {
      handleDestroyTopOpponentShields(action.count, tgtCtx.opponentPlayerId as string, ctx);
      break;
    }

    case "recoverHP": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      handleRecoverHPAction(targets, action.amount, ctx);
      break;
    }

    case "recoverHPEventCard": {
      if (eventCardMatches(action.sourceFilter, ctx, tgtCtx)) {
        handleRecoverHPAction([ctx.triggerContext!.cardId! as CardInstanceId], action.amount, ctx);
      }
      break;
    }

    case "rest": {
      if (action.requiresPaidExResources && (ctx.triggerContext?.paidExResources ?? 0) === 0) {
        break;
      }
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      ctx.previousResolvedTargets = targets;
      handleRestAction(targets, ctx, { allowSubstitution: action.allowSubstitution });
      break;
    }

    case "substituteBaseRestWithSelf":
    case "substituteUnitRestWithSelf":
      // Declarative marker consumed by handleRestAction. Substitution
      // effects are not independently executable.
      break;

    case "setActive": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      handleSetActiveAction(targets, ctx);
      if (action.cantAttackDuration) {
        for (const cardId of targets) {
          pushPreventiveEffect(
            { kind: "restriction", restriction: "cannot-attack" },
            cardId as string,
            mapDuration(action.cantAttackDuration),
            ctx,
          );
        }
      }
      break;
    }

    case "changeAttackTarget": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      const combat = ctx.G.turnMetadata.pendingCombat;
      const attackerOwner = combat?.attackerId
        ? ctx.framework.cards.getOwner(combat.attackerId)
        : undefined;
      if (
        combat &&
        targets[0] &&
        attackerOwner !== undefined &&
        attackerOwner !== ctx.sourcePlayerId
      ) {
        combat.target = targets[0] as string;
      }
      break;
    }

    case "destroy": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      ctx.destroyedUnitOwners = handleDestroyAction(targets, ctx);
      break;
    }

    case "chooseBattleAttacker": {
      const [attackerId] = resolveActionTargets(action.target, ctx, tgtCtx);
      if (!attackerId) break;
      const opponentChooses = action.defenderChosenBy === "opponent";
      enqueueFollowUpEffect(
        ctx,
        {
          type: "triggered",
          activation: { timing: [] },
          directives: [
            {
              action: {
                action: "beginDamageStepBattle",
                attackingUnitId: attackerId,
                target: {
                  owner: opponentChooses ? "friendly" : "opponent",
                  cardType: "unit",
                  zone: "battleArea",
                  count: 1,
                },
              },
            },
          ],
          sourceText: ctx.currentEffect?.sourceText ?? "",
        },
        {
          controllerId: opponentChooses ? tgtCtx.opponentPlayerId : ctx.sourcePlayerId,
          resolutionOrderSelected: true,
        },
      );
      break;
    }

    case "beginDamageStepBattle": {
      const attackerId = action.attackingUnitId ?? ctx.sourceCardId;
      if (!attackerId) break;
      const attackerPlayerId = ctx.framework.cards.getOwner(attackerId);
      if (
        !attackerPlayerId ||
        !ctx.framework.zones
          .getCards({ zone: "battleArea", playerId: attackerPlayerId })
          .includes(attackerId)
      )
        break;
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      for (const targetId of targets) {
        const targetOwnerId = ctx.framework.cards.getOwner(targetId as string) as
          | string
          | undefined;
        if (!targetOwnerId || targetOwnerId === attackerPlayerId) continue;
        // This effect skips straight to the Damage Step, but it is still a
        // battle. Keep its combatants available while damage and triggered
        // effects resolve so predicates such as `isBattling` and
        // `isBeingAttacked` retain their printed meaning.
        const previousCombat = ctx.G.turnMetadata.pendingCombat;
        ctx.G.turnMetadata.pendingCombat = {
          stage: "damage-step",
          attackerId,
          attackerPlayerId,
          target: targetId as string,
        };
        try {
          resolveDirectBattle(ctx.G, attackerId, attackerPlayerId, targetId as string, {
            G: ctx.G,
            sourcePlayerId: attackerPlayerId,
            sourceCardId: attackerId,
            framework: ctx.framework,
            destructionDamageType: "battle",
          });
        } finally {
          ctx.G.turnMetadata.pendingCombat = previousCombat;
        }
      }
      break;
    }

    case "destroyEventCard": {
      const eventCardId = ctx.triggerContext?.cardId;
      if (eventCardId && preflightResolved(action, ctx))
        handleDestroyAction([eventCardId as CardInstanceId], ctx);
      break;
    }

    case "exile": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      handleExileAction(targets, ctx);
      break;
    }

    case "exileSelf":
      if (ctx.sourceCardId) {
        handleExileAction([ctx.sourceCardId as CardInstanceId], ctx);
      }
      break;

    // ── Zone movement ────────────────────────────────────────────────────────
    case "returnToHand": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      handleReturnToHandAction(targets, ctx);
      break;
    }

    case "returnEventCardToHand": {
      const eventCardId = ctx.triggerContext?.cardId;
      if (eventCardId) handleReturnToHandAction([eventCardId as CardInstanceId], ctx);
      break;
    }

    case "returnPairedPilotToHand":
      handleReturnPairedPilotToHandAction(ctx, action.color);
      break;

    case "returnPairedCardToDeck":
      handleReturnPairedCardToDeckAction(action.position, ctx);
      break;

    case "returnToDeck": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      const unitId = targets[0];
      // Q427 and rules 3-3-6 / 4-1-7. The owner chooses the order privately.
      // A token ceases to exist immediately, leaving no order to choose.
      if (
        targets.length === 1 &&
        unitId &&
        !action.shuffle &&
        ctx.G.pilotAssignments[unitId] &&
        !ctx.framework.cards.getMeta(unitId)?.isToken
      ) {
        const owner = ctx.framework.cards.getOwner(unitId);
        if (!owner) break;
        const top = action.position === "top";
        enqueueFollowUpEffect(
          ctx,
          {
            type: "triggered",
            activation: { timing: [] },
            directives: [
              {
                kind: "chooseOne",
                options: (["unit", "pilot"] as const).map((outermost) => ({
                  label: `${outermost === "unit" ? "Unit" : "Pilot"} on ${top ? "top" : "the bottom"}`,
                  directives: [
                    {
                      action: {
                        action: "returnOrderedPair",
                        position: action.position,
                        unitId,
                        outermost,
                      },
                    },
                  ],
                })),
              },
            ],
            sourceText: ctx.currentEffect?.sourceText ?? "",
          },
          { controllerId: owner, resolutionOrderSelected: true },
        );
        break;
      }
      handleReturnToDeckAction(targets, action.position, ctx, action.shuffle);
      break;
    }

    case "returnOrderedPair": {
      const { unitId, position, outermost } = action;
      if (
        !ctx.G.pilotAssignments[unitId] ||
        ctx.framework.cards.getOwner(unitId) !== ctx.sourcePlayerId
      )
        break;
      handleReturnToDeckAction([unitId as CardInstanceId], position, ctx, false, outermost);
      break;
    }

    case "placeInTrash": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      handlePlaceInTrashAction(targets, ctx);
      break;
    }

    case "deploy": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      handleDeployAction(targets, ctx, action.deployState);
      break;
    }

    case "deployMatchingToken": {
      const [chosen] = resolveActionTargets(action.target, ctx, tgtCtx);
      const spec = chosen && ctx.framework.cards.getMeta(chosen)?.tokenSpec;
      if (spec) {
        handleDeployTokenAction({ ...spec, deployState: action.deployState }, 1, ctx);
      }
      break;
    }

    case "deployToken": {
      const recipients =
        action.recipient === "destroyedUnitOwner"
          ? (ctx.destroyedUnitOwners ?? [])
          : [ctx.sourcePlayerId];
      for (const sourcePlayerId of recipients) {
        handleDeployTokenAction(action.token, action.count ?? 1, { ...ctx, sourcePlayerId });
      }
      break;
    }

    case "deploySelf":
      if (ctx.sourceCardId) {
        handleDeploySelfAction(ctx.sourceCardId, ctx);
      }
      break;

    case "deploySelfAsUnit": {
      if (!ctx.sourceCardId) break;
      const printedDefinition = ctx.framework.cards.getDefinition(ctx.sourceCardId);
      if (printedDefinition?.type !== "pilot") break;
      const { apBonus: _apBonus, hpBonus: _hpBonus, ...cardBase } = printedDefinition;
      const definitionOverride: UnitCard = {
        ...cardBase,
        type: "unit",
        ap: action.ap,
        hp: action.hp,
        battlefieldZones: ["space", "earth"],
      };
      handleDeploySelfAction(ctx.sourceCardId, ctx, { definitionOverride });
      break;
    }

    case "deployBaseToken":
    case "deployExBase": {
      const definition =
        action.action === "deployBaseToken"
          ? BASE_TOKEN_PRINTINGS[action.printedCardNumber]
          : exbExBase001;
      if (!definition) throw new Error("Missing printed Base token");
      const count = action.count ?? 1;
      for (let i = 0; i < count; i++) {
        const counter = action.action === "deployBaseToken" ? "baseToken" : "exBaseToken";
        const tokenIndex = (ctx.G.eventCounters[counter] ?? 0) + 1;
        ctx.G.eventCounters[counter] = tokenIndex;
        const tokenId =
          action.action === "deployBaseToken"
            ? `base_token_${tokenIndex}`
            : `ex_base_token_${tokenIndex}`;
        ctx.framework.cards.registerDefinition(tokenId, definition, ctx.sourcePlayerId as PlayerId);
        ctx.framework.zones.placeToken(
          tokenId,
          { zone: "baseSection", playerId: ctx.sourcePlayerId },
          ctx.sourcePlayerId as PlayerId,
          { isToken: true, tokenDefinitionId: definition.cardNumber },
        );
        ctx.G.turnMetadata.deployedThisTurn.push(tokenId);
        ctx.framework.cards.patchMeta(tokenId, { deployedThisTurn: true, exhausted: false });

        emitGundamEvent(ctx.framework.events, {
          kind: "BASE_PLACED",
          payload: { cardId: tokenId, playerId: ctx.sourcePlayerId, isToken: true },
        });
        emitGundamLog(ctx.framework, {
          type: "gundam.effect.movedToZone",
          values: { cardId: tokenId, from: "token", to: "baseSection" },
          visibility: { mode: "PUBLIC" },
          category: "action",
        });
        enqueueBaseSectionExcessManagement(ctx.G, ctx.sourcePlayerId, tokenId, ctx.framework);
        enqueueMoveCompletionFence(ctx.G, ctx.sourcePlayerId, ctx.framework, [
          {
            kind: "emitEvent",
            event: {
              kind: "BASE_DEPLOYED",
              payload: { cardId: tokenId, playerId: ctx.sourcePlayerId, isToken: true },
            },
          },
        ]);
      }
      break;
    }

    case "addSelfToHand":
      if (ctx.sourceCardId) {
        const ownerId = ctx.framework.cards.getOwner(ctx.sourceCardId);
        if (ownerId) {
          ctx.framework.zones.moveCard(ctx.sourceCardId, {
            zone: "hand",
            playerId: ownerId as string,
          });
          emitGundamLog(ctx.framework, {
            type: "gundam.effect.returnedToHand",
            values: { cardId: ctx.sourceCardId, playerId: ownerId as string },
            visibility: { mode: "PUBLIC" },
            category: "action",
          });
        }
      }
      break;

    case "addShieldToHand":
      handleAddShieldToHandAction(
        action.target
          ? resolveActionTargets(action.target, ctx, tgtCtx)
          : ctx.framework.zones
              .getCards({ zone: "shieldArea", playerId: ctx.sourcePlayerId })
              .slice(0, action.count),
        ctx.sourcePlayerId,
        ctx.framework,
      );
      break;

    case "addFromTrash": {
      // Route trash-zone tutoring through the shared resolver so `count` +
      // `chosenTargets` are honoured identically to other counted filters.
      // `EffectAction` target shapes don't require `zone`, so we defensively
      // validate (and force-set) `zone: "trash"` here rather than trusting
      // card data — a missing/incorrect zone would otherwise let
      // `gatherAllCards` tutor from hand/battle/resource. Counted filters on
      // activated/command effects halt via `findChoiceDirective` so the
      // controller can pick; triggered/burst fall through to the
      // deterministic first-N clamp inside `resolveActionTargets`.
      if (action.target.zone && action.target.zone !== "trash") {
        throw new Error(
          `Invalid addFromTrash target zone: ${String(action.target.zone)} (must be "trash")`,
        );
      }
      const targets = resolveActionTargets({ ...action.target, zone: "trash" }, ctx, tgtCtx);
      for (const cardId of targets) {
        ctx.framework.zones.moveCard(cardId as string, {
          zone: "hand",
          playerId: ctx.sourcePlayerId,
        });
        emitGundamLog(ctx.framework, {
          type: "gundam.effect.movedToZone",
          values: { cardId: cardId as string, from: "trash", to: "hand" },
          visibility: { mode: "PUBLIC" },
          category: "action",
        });
      }
      break;
    }

    case "addFromTrashThenDiscard": {
      if (action.target.zone && action.target.zone !== "trash") {
        throw new Error(
          `Invalid addFromTrashThenDiscard target zone: ${String(action.target.zone)} (must be "trash")`,
        );
      }
      const targets = resolveActionTargets({ ...action.target, zone: "trash" }, ctx, tgtCtx);
      ctx.previousResolvedTargets = targets;
      for (const cardId of targets) {
        ctx.framework.zones.moveCard(cardId as string, {
          zone: "hand",
          playerId: ctx.sourcePlayerId,
        });
      }
      if (targets.length > 0) enqueueDiscardChoice(ctx, action.discardCount);
      break;
    }

    case "placeResource": {
      // Rules 3-6-1 and 4-4-1: a normal Resource is placed from the
      // controller's resource deck. The source card remains where its own
      // lifecycle puts it (for a Command, trash after the effect ends).
      if (!canPlaceResource(ctx.sourcePlayerId, false, ctx.framework)) break;
      const [placedCardId] = ctx.framework.zones.drawCards({
        from: { zone: "resourceDeck", playerId: ctx.sourcePlayerId },
        to: { zone: "resourceArea", playerId: ctx.sourcePlayerId },
        count: 1,
      });
      if (!placedCardId) break;
      if (action.state === "rested") {
        ctx.G.exhausted[placedCardId] = true;
        ctx.framework.cards.patchMeta(placedCardId, { exhausted: true });
      }
      emitGundamLog(ctx.framework, {
        type: "gundam.effect.resourcePlaced",
        values: {
          playerId: ctx.sourcePlayerId,
          cardId: placedCardId,
          state: action.state === "rested" ? "rested" : "active",
        },
        visibility: { mode: "PUBLIC" },
        category: "action",
      });
      break;
    }

    case "placeExResource": {
      const count = action.count ?? 1;
      const recipients =
        action.recipients === "all" ? Object.keys(ctx.G.players) : [ctx.sourcePlayerId];
      for (const recipientId of recipients) {
        for (let i = 0; i < count; i++) {
          if (!canPlaceResource(recipientId, true, ctx.framework)) break;
          const tokenIndex = (ctx.G.eventCounters.exResourceToken ?? 0) + 1;
          ctx.G.eventCounters.exResourceToken = tokenIndex;
          const tokenId = `ex_resource_token_${tokenIndex}`;
          ctx.framework.cards.registerDefinition(
            tokenId,
            exrExResource001,
            recipientId as PlayerId,
          );
          ctx.framework.zones.placeToken(
            tokenId,
            { zone: "resourceArea", playerId: recipientId },
            recipientId as PlayerId,
            { isToken: true, tokenDefinitionId: exrExResource001.cardNumber },
          );
          if (action.state === "rested") {
            ctx.G.exhausted[tokenId] = true;
            ctx.framework.cards.patchMeta(tokenId, { exhausted: true });
          }
          emitGundamLog(ctx.framework, {
            type: "gundam.effect.resourcePlaced",
            values: {
              playerId: recipientId,
              cardId: tokenId,
              state: action.state === "rested" ? "rested" : "active",
            },
            visibility: { mode: "PUBLIC" },
            category: "action",
          });

          const exEvent = {
            type: "exResourcePlaced" as const,
            cardId: tokenId,
            playerId: recipientId,
            ownerId: recipientId,
          };
          enqueueObserverTriggers(ctx.G, exEvent, ctx.framework, undefined);

          emitGundamEvent(ctx.framework.events, {
            kind: "EX_RESOURCE_PLACED",
            payload: {
              playerId: recipientId,
              cardId: tokenId,
            },
          });
        }
      }
      break;
    }

    case "lookAtTopDeck": {
      handleLookAtTopDeckAction(action, ctx);
      break;
    }

    // ── Modifiers ────────────────────────────────────────────────────────────
    case "grantKeyword": {
      // Route through resolveActionTargets so `count` + `chosenTargets` are
      // honoured (rule 10-3-3). Without the clamp, activated abilities like
      // Gamow's "Choose 1 friendly (ZAFT) Unit. It gains <Breach 3>" would
      // buff every matching friendly instead of the chosen one.
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      ctx.previousResolvedTargets = targets;
      // A triggered grant counts matching Units once at resolution. Constant
      // grants are recomputed by the derived state layer instead.
      const copies = action.countFilter
        ? evaluateTargetFilter(action.countFilter, gatherAllCards(tgtCtx), tgtCtx).length
        : 1;
      if (!copies) break;
      handleGrantKeywordAction(
        targets,
        action.keyword,
        (action.keywordValue ?? 1) * copies,
        action.duration,
        ctx,
      );
      break;
    }

    case "grantKeywordEventCard": {
      const eventCardId = ctx.triggerContext?.cardId;
      if (eventCardId && eventCardMatches(action.sourceFilter, ctx, tgtCtx)) {
        const targets = [eventCardId as CardInstanceId];
        ctx.previousResolvedTargets = targets;
        handleGrantKeywordAction(
          targets,
          action.keyword,
          action.keywordValue ?? 1,
          action.duration,
          ctx,
        );
      }
      break;
    }

    case "grantKeywordEventSource": {
      const eventSourceCardId = ctx.triggerContext?.eventSourceCardId;
      if (eventSourceCardId && eventSourceMatches(action.sourceFilter, ctx, tgtCtx)) {
        const targets = [eventSourceCardId as CardInstanceId];
        ctx.previousResolvedTargets = targets;
        handleGrantKeywordAction(
          targets,
          action.keyword,
          action.keywordValue ?? 1,
          action.duration,
          ctx,
        );
      }
      break;
    }

    case "copyKeywordEffects": {
      const sources = resolveActionTargets(action.source, ctx, tgtCtx);
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      ctx.previousResolvedTargets = targets;
      const sourceDef = sources[0]
        ? (ctx.framework.cards.getDefinition(sources[0] as string) as Card | undefined)
        : undefined;
      for (const keyword of sourceDef?.keywordEffects ?? []) {
        handleGrantKeywordAction(
          targets,
          keyword.keyword,
          keyword.value ?? 1,
          action.duration,
          ctx,
        );
      }
      break;
    }

    case "grantTrait": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      ctx.previousResolvedTargets = targets;
      for (const cardId of targets) {
        ctx.G.continuousEffects.push({
          id: `trait_${ctx.G.continuousEffects.length + 1}_${ctx.framework.state.status.turn}`,
          sourceId: ctx.sourceCardId ?? "",
          targetId: cardId as string,
          payload: { kind: "trait-grant", trait: action.trait },
          duration: mapDuration(action.duration),
          createdAtTurn: ctx.framework.state.status.turn,
        });
      }
      break;
    }

    case "statModifier": {
      // Route through resolveActionTargets so `count` + `chosenTargets` are
      // honoured (rule 10-3-3). Critical for <Support N> (synthesised to
      // `statModifier { count: 1 }`) and activated bases/units whose
      // printed text reads "Choose 1 ... Unit. It gets AP+/-N".
      const candidates = resolveActionTargets(action.target, ctx, tgtCtx);
      // Q466, Q529: "it" still refers to the chosen card if Rest was a
      // no-op. The conditional portion never targets every matching Unit.
      const targets = action.usePreviousTargets
        ? candidates.filter((id) => ctx.previousResolvedTargets?.includes(id))
        : candidates;
      const linkAttackBefore =
        action.readySourceOnLinkApIncrease && action.stat === "ap"
          ? targets
              .filter((id) => isLinkUnit(id, ctx.G, ctx.framework.cards))
              .map((id) => ({
                id,
                ap: getEffectiveStats(id, ctx.G, ctx.framework.cards, ctx.framework).ap,
              }))
          : undefined;
      const replacement = action.insteadIfKeyword;
      if (replacement) {
        for (const target of targets) {
          const keywords = getEffectiveStats(
            target,
            ctx.G,
            ctx.framework.cards,
            ctx.framework,
          ).keywords;
          const amount = keywords.includes(replacement.keyword)
            ? replacement.amount
            : action.amount;
          handleStatModifierAction([target], action.stat, amount, action.duration, ctx);
        }
      } else {
        handleStatModifierAction(targets, action.stat, action.amount, action.duration, ctx);
      }
      if (
        linkAttackBefore?.some(
          ({ id, ap }) => getEffectiveStats(id, ctx.G, ctx.framework.cards, ctx.framework).ap > ap,
        )
      ) {
        handleSetActiveAction(
          resolveActionTargets({ owner: "self", cardType: "unit" }, ctx, tgtCtx),
          ctx,
        );
      }
      if (
        ctx.sourceCardId &&
        action.stat === "ap" &&
        action.amount > 0 &&
        ctx.currentEffect !== undefined &&
        isSupportActivatedEffect(ctx.currentEffect)
      ) {
        for (const targetId of targets) {
          const event = {
            type: "supportUsed",
            cardId: targetId as string,
            playerId: ctx.sourcePlayerId,
            supportSourceId: ctx.sourceCardId,
            amount: action.amount,
          };
          enqueueOwnCardTriggers(ctx.G, event, ctx.sourceCardId, ctx.sourcePlayerId, ctx.framework);
        }
      }
      break;
    }

    case "statModifierByEventPaidCost": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      const amount = ctx.triggerContext?.paidResources ?? 0;
      if (amount > 0) {
        handleStatModifierAction(targets, action.stat, amount, action.duration, ctx);
      }
      break;
    }

    case "statModifierByCount": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      const count = evaluateTargetFilter(action.countFilter, gatherAllCards(tgtCtx), tgtCtx).length;
      handleStatModifierAction(
        targets,
        action.stat,
        action.amountPerMatch * count,
        action.duration,
        ctx,
      );
      break;
    }

    case "statModifierByUniqueNameCount": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      const count = countUniqueNames(action.countFilter, ctx, tgtCtx);
      handleStatModifierAction(
        targets,
        action.stat,
        action.amountPerUniqueName * count,
        action.duration,
        ctx,
      );
      break;
    }

    case "pairSourceFromZone": {
      if (
        !ctx.sourceCardId ||
        ctx.framework.cards.getZone(ctx.sourceCardId)?.split(":")[0] !== action.requiredZone
      ) {
        break;
      }
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      if (targets.length > 0) {
        handlePairPilotAction(ctx.sourceCardId, targets[0]! as string, ctx);
      }
      break;
    }

    case "pairPilot": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      if (ctx.sourceCardId && targets.length > 0) {
        const targetId = targets[0]! as string;
        if (action.target.cardType === "pilot") {
          // A Unit ability selects the Pilot that will be paired to its source.
          handlePairPilotAction(targetId, ctx.sourceCardId, ctx);
        } else if (action.target.cardType === "unit") {
          // A Command acting as a Pilot selects the Unit that receives it.
          handlePairPilotAction(ctx.sourceCardId, targetId, ctx);
        }
      }
      break;
    }

    case "pairEventCardAsPilot": {
      const eventCardId = ctx.triggerContext?.cardId;
      const eventCardDef = eventCardId ? ctx.framework.cards.getDefinition(eventCardId) : undefined;
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      if (!eventCardId || eventCardDef?.type !== "command" || !eventCardDef.pilotName) break;
      if (targets.length > 0) {
        handlePairPilotAction(eventCardId, targets[0]! as string, ctx);
      }
      break;
    }

    // ── Continuous / preventive effects ─────────────────────────────────────
    case "preventActive":
    case "preventStatReduction":
    case "preventDamage":
    case "reduceNextDamage":
    case "redirectBattleDamage":
    case "preventDestroy":
    case "reduceDamageToZone":
    case "preventDamageToZone":
    case "restrictUnit":
    case "cantAttack":
    case "allowAttackDeployedThisTurn":
    case "cantTargetPlayer":
    case "chooseAttackTarget":
    case "forceAttackTarget":
      // These effects set up restrictions tracked in continuousEffects or meta.
      // Simplified: add a restriction to affected cards.
      handlePreventiveAction(action, ctx, tgtCtx);
      break;

    // ── Timing redirect ──────────────────────────────────────────────────────
    case "activateTiming": {
      // "Activate this card's 【Main】/【Action】" — re-trigger effects
      // at the given timing. Used by Burst effects that replay a command.
      // Enqueue the replay instead of executing it inline so bounded target
      // choices halt through the same simulator protocol as every other
      // effect. The outer Burst has already been accepted, so this nested
      // effect is mandatory but retains Burst priority.
      if (ctx.sourceCardId) {
        enqueueIndirectCommandActivation(ctx.sourceCardId, action.timing, ctx);
      }
      break;
    }

    case "activatePairedCardTiming": {
      const pairedCardId = ctx.sourceCardId ? ctx.G.pilotAssignments[ctx.sourceCardId] : undefined;
      if (!pairedCardId) break;
      enqueueIndirectCommandActivation(pairedCardId, action.timing, ctx, {
        kind: "activatedWhilePaired",
        hostUnitId: ctx.sourceCardId as CardInstanceId,
      });
      break;
    }

    case "deployFromTrash": {
      handleDeployFromTrashAction(action.levelAtMost, action.payCost, action.target, ctx);
      break;
    }

    default:
      // Unknown action — silently skip
      break;
  }
}

// =============================================================================
// Helpers
// =============================================================================

function sourceStatDamageAmount(
  action: Extract<EffectAction, { action: "dealDamageBySourceStat" }>,
  ctx: EffectExecutionContext,
): number {
  if (!ctx.sourceCardId) return 0;
  const def = ctx.framework.cards.getDefinition(ctx.sourceCardId) as Card | undefined;
  if (def?.type !== "unit") return 0;
  const stats = getEffectiveStats(ctx.sourceCardId, ctx.G, ctx.framework.cards, ctx.framework);
  const divisor = Math.max(1, action.divisor);
  return Math.floor(stats[action.stat] / divisor) * action.damagePerStep;
}

function drawByEffect(count: number, playerId: string, ctx: EffectExecutionContext): string[] {
  const drawnIds = handleDrawAction(count, playerId, ctx.framework);
  if (drawnIds.length === 0 || ctx.framework.state.status.gameEnded) return drawnIds;
  const players = (ctx.G.turnMetadata.drewByEffectPlayerIds ??= []);
  if (!players.includes(playerId)) players.push(playerId);
  enqueueObserverTriggers(
    ctx.G,
    {
      type: "drawByEffect" as const,
      playerId,
      ownerId: playerId,
      count: drawnIds.length,
      cardIds: drawnIds,
      sourceCardId: ctx.sourceCardId,
    },
    ctx.framework,
    ctx.sourceCardId,
  );
  return drawnIds;
}

function eventSourceMatches(
  sourceFilter: Extract<EffectAction, { action: "dealDamageEventSource" }>["sourceFilter"],
  ctx: EffectExecutionContext,
  tgtCtx: ReturnType<typeof buildTargetResolutionContext>,
): boolean {
  const eventSourceCardId = ctx.triggerContext?.eventSourceCardId;
  if (!eventSourceCardId) return false;
  if (!sourceFilter) return true;
  const eventSourceCard = ctx.framework.cards.get(eventSourceCardId);
  if (!eventSourceCard) return false;
  return evaluateTargetFilter(sourceFilter, [eventSourceCard], tgtCtx).includes(
    eventSourceCardId as CardInstanceId,
  );
}

function eventCardMatches(
  sourceFilter: TargetFilter | undefined,
  ctx: EffectExecutionContext,
  tgtCtx: ReturnType<typeof buildTargetResolutionContext>,
): boolean {
  const eventCardId = ctx.triggerContext?.cardId;
  if (!eventCardId) return false;
  if (!sourceFilter) return true;
  const eventCard = ctx.framework.cards.get(eventCardId);
  if (!eventCard) return false;
  const target: TargetFilter = {
    ...sourceFilter,
    zone: sourceFilter.zone ?? tgtCtx.getCardZone(eventCard),
  };
  return evaluateTargetFilter(target, [eventCard], tgtCtx).includes(eventCardId as CardInstanceId);
}

function isConditionalDirective(directive: Directive): directive is ConditionalDirective {
  return "condition" in directive && "thenDirectives" in directive;
}

function isChooseOneDirective(directive: Directive): directive is ChooseOneDirective {
  return "kind" in directive && (directive as { kind?: string }).kind === "chooseOne";
}

function gatherAllCards(tgtCtx: ReturnType<typeof buildTargetResolutionContext>) {
  // Collect cards from all battle-relevant zones
  const zones = [
    "battleArea",
    "baseSection",
    "hand",
    "trash",
    "shieldArea",
    "resourceArea",
  ] as const;
  const playerIds = (tgtCtx.allPlayerIds ?? [
    tgtCtx.sourcePlayerId,
    tgtCtx.opponentPlayerId,
  ]) as readonly string[];
  const cards = [];
  for (const playerId of playerIds) {
    for (const zone of zones) {
      cards.push(...tgtCtx.getCardsInZone(playerId as typeof tgtCtx.sourcePlayerId, zone));
    }
  }
  return cards;
}

function countUniqueNames(
  filter: import("@tcg/gundam-types").TargetFilter,
  ctx: EffectExecutionContext,
  tgtCtx: ReturnType<typeof buildTargetResolutionContext>,
): number {
  const matchedIds = evaluateTargetFilter(filter, gatherAllCards(tgtCtx), tgtCtx);
  const names = new Set<string>();
  for (const id of matchedIds) {
    const def = ctx.framework.cards.getDefinition(id as string) as Card | undefined;
    if (def) names.add(def.name.toLowerCase());
  }
  return names.size;
}

function handleAddShieldToHandAction(
  shieldIds: readonly string[],
  playerId: string,
  framework: FrameworkWriteAPI,
): void {
  for (const cardId of shieldIds) {
    framework.zones.moveCard(cardId, { zone: "hand", playerId });
  }
  if (shieldIds.length > 0) {
    emitGundamLog(framework, {
      type: "gundam.effect.shieldsAddedToHand",
      values: { playerId, count: shieldIds.length },
      visibility: { mode: "PUBLIC" },
      category: "action",
    });
  }
}

let preventiveEffectIdCounter = 0;

function pushPreventiveEffect(
  payload: ContinuousEffectPayload,
  targetId: string,
  duration: ContinuousEffectEntry["duration"],
  ctx: EffectExecutionContext,
): void {
  ctx.G.continuousEffects.push({
    id: `prev_${++preventiveEffectIdCounter}`,
    sourceId: ctx.sourceCardId ?? "",
    targetId,
    payload,
    duration,
    createdAtTurn: ctx.framework.state.status.turn,
  });
}

function handlePreventiveAction(
  action: EffectAction,
  ctx: EffectExecutionContext,
  tgtCtx: ReturnType<typeof buildTargetResolutionContext>,
): void {
  switch (action.action) {
    case "restrictUnit": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      const restrictionNames = {
        cannotSetActive: "cannot-set-active",
        cannotReadyByOwnEffect: "cannot-ready-by-own-effect",
        cannotAttack: "cannot-attack",
        cannotBeAttacked: "cannot-be-attacked",
        cannotPairPilot: "cannot-pair-pilot",
        cannotActivateBlocker: "cannot-activate-blocker",
      } as const;
      for (const cardId of targets) {
        for (const restriction of action.restrictions) {
          pushPreventiveEffect(
            { kind: "restriction", restriction: restrictionNames[restriction] },
            cardId as string,
            action.duration ? mapDuration(action.duration) : "permanent",
            ctx,
          );
        }
      }
      break;
    }

    case "preventActive": {
      // "It won't be set as active during the start phase of your opponent's next turn."
      // Push a prevent-active restriction on each target, lasting until the start of
      // next turn (cleaned up after the active step processes it).
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      for (const cardId of targets) {
        pushPreventiveEffect(
          { kind: "restriction", restriction: "prevent-active" },
          cardId as string,
          "until-start-of-next-turn",
          ctx,
        );
      }
      break;
    }

    case "preventStatReduction": {
      // Push a restriction onto each target that blocks negative modifiers for `stat`.
      // Route through resolveActionTargets so `count` + `chosenTargets` are
      // honoured (rule 10-3-3) — "Choose 1 friendly Unit. It can't get AP-"
      // would otherwise protect every matching friendly.
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      for (const cardId of targets) {
        pushPreventiveEffect(
          { kind: "restriction", restriction: `prevent-stat-reduction-${action.stat}` },
          cardId as string,
          "permanent",
          ctx,
        );
      }
      break;
    }

    case "preventDamage": {
      // Push a prevent-damage entry on each target; unitFilter describes which attackers are blocked.
      // Route through resolveActionTargets so `count` + `chosenTargets` are
      // honoured (rule 10-3-3) — otherwise "Choose 1 friendly Unit" would
      // protect every matching friendly Unit instead of just the chosen one.
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      for (const cardId of targets) {
        pushPreventiveEffect(
          {
            kind: "prevent-damage",
            unitFilter: action.unitFilter,
            damageType: action.damageType,
            sourceCardType: action.sourceCardType,
            source: action.source,
            maxDamageAmount: action.maxDamageAmount,
          },
          cardId as string,
          // Honor card-data `duration` when supplied — most cards print
          // "during this turn" or "during this battle". Default to
          // "permanent" so existing card data without an explicit
          // duration keeps its previous semantics.
          action.duration ? mapDuration(action.duration) : "permanent",
          ctx,
        );
      }
      break;
    }

    case "reduceNextDamage": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      const amount =
        action.exResourceAmount !== undefined && (ctx.triggerContext?.paidExResources ?? 0) > 0
          ? action.exResourceAmount
          : action.amount;
      for (const cardId of targets) {
        pushPreventiveEffect(
          {
            kind: "damage-reduction",
            unitFilter: action.unitFilter,
            amount,
            damageType: action.damageType,
            source: action.source,
            consuming: action.consuming,
          },
          cardId as string,
          mapDuration(action.duration),
          ctx,
        );
      }
      break;
    }

    case "redirectBattleDamage": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      const redirectTargets = resolveActionTargets(action.redirectTo, ctx, tgtCtx);
      const redirectToId = redirectTargets[0] as string | undefined;
      if (!redirectToId) break;
      for (const cardId of targets) {
        pushPreventiveEffect(
          { kind: "battle-damage-redirect", redirectToId },
          cardId as string,
          mapDuration(action.duration),
          ctx,
        );
      }
      break;
    }

    case "preventDestroy": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      for (const cardId of targets) {
        pushPreventiveEffect(
          { kind: "prevent-destroy", source: action.source },
          cardId as string,
          mapDuration(action.duration),
          ctx,
        );
      }
      break;
    }

    case "cantAttack": {
      // The existing canAttack() check already enforces "cannot-attack" restrictions.
      // Route through resolveActionTargets so `count` + `chosenTargets` are
      // honoured (rule 10-3-3) — otherwise "Choose 1 Blocker" would gag
      // every Blocker instead of just the chosen one.
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      for (const cardId of targets) {
        pushPreventiveEffect(
          { kind: "restriction", restriction: "cannot-attack" },
          cardId as string,
          mapDuration(action.duration),
          ctx,
        );
      }
      break;
    }

    case "cantTargetPlayer": {
      const sourceId = sourceIdentityCardId(ctx);
      if (sourceId) {
        pushPreventiveEffect(
          { kind: "restriction", restriction: "cannot-target-player" },
          sourceId,
          "this-turn",
          ctx,
        );
      }
      break;
    }

    case "allowAttackDeployedThisTurn": {
      const targets = resolveActionTargets(action.target, ctx, tgtCtx);
      for (const cardId of targets) {
        pushPreventiveEffect(
          {
            kind: "allow-attack-deployed-this-turn",
            ...(action.attackTarget ? { attackTarget: action.attackTarget } : {}),
          },
          cardId as string,
          mapDuration(action.duration),
          ctx,
        );
      }
      break;
    }

    case "reduceDamageToZone": {
      pushPreventiveEffect(
        {
          kind: "zone-damage-reduction",
          amount: action.amount,
          protectedArea: action.protectedArea,
          source: action.source,
          damageType: action.damageType,
        },
        ctx.sourcePlayerId,
        mapDuration(action.duration),
        ctx,
      );
      break;
    }

    case "preventDamageToZone": {
      // Area-level protection — targetId is the source player who owns the area.
      pushPreventiveEffect(
        {
          kind: "prevent-damage-to-zone",
          damageType: action.damageType,
          protectedArea: action.protectedArea,
          unitFilter: action.unitFilter,
        },
        ctx.sourcePlayerId,
        mapDuration(action.duration),
        ctx,
      );
      break;
    }

    case "chooseAttackTarget": {
      // Grant units matching `action.unit` the *option* to attack targets
      // matching `action.attackTarget` (may-choose / permissive semantics).
      // Route through resolveActionTargets so `count` + `chosenTargets` are
      // honoured (rule 10-3-3) — a card reading "Choose 1 friendly Unit.
      // It may choose an active enemy Unit …" must bind to the picked
      // unit only, not every matching friendly.
      const unitFilter =
        action.exResourceUnitCount !== undefined && (ctx.triggerContext?.paidExResources ?? 0) > 0
          ? { ...action.unit, count: action.exResourceUnitCount }
          : action.unit;
      const unitTargets = resolveActionTargets(unitFilter, ctx, tgtCtx);
      for (const cardId of unitTargets) {
        pushPreventiveEffect(
          { kind: "grant-attack-target-option", attackTarget: action.attackTarget },
          cardId as string,
          mapDuration(action.duration ?? "permanent"),
          ctx,
        );
      }
      break;
    }

    case "forceAttackTarget": {
      const forcedTargets = resolveActionTargets(action.attackTarget, ctx, tgtCtx);
      if (forcedTargets.length === 0) break;
      const attackTargetId = forcedTargets[0] as string;
      const unitTargets = resolveActionTargets(action.unit, ctx, tgtCtx);
      for (const cardId of unitTargets) {
        pushPreventiveEffect(
          {
            kind: "force-attack-target",
            attackTarget: action.attackTarget,
            attackTargetId,
          },
          cardId as string,
          mapDuration(action.duration ?? "permanent"),
          ctx,
        );
      }
      break;
    }

    default:
      break;
  }
}
