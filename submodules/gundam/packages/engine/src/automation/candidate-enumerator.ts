import type { PlayerId } from "../types/branded.ts";
import type { MatchState } from "../types/match-state.ts";
import type { GundamMoveName } from "../gundam/moves/move-name.ts";
import {
  enumerateAvailableMovesDetailed,
  type AvailableMove,
} from "../runtime/match-runtime.queries.ts";
import { getMoveProcedure } from "../runtime/match-runtime.procedure.ts";
import type { MatchStaticResources } from "../runtime/static-resources.ts";

import { commandToCandidate, type GundamBotCandidate } from "./candidate-types.ts";
import {
  seedPrimaryCardInput,
  selectModeInputBinding,
  selectTargetInputBinding,
} from "./move-binding.ts";
import {
  buildPendingChoicePrompt,
  evaluateLegalTargets,
  priorityHead,
} from "../gundam/effects/pending-effects.ts";
import type { DeckLookAnswer, GundamG, PendingDeckLookPrompt } from "../gundam/types.ts";
import { buildReadAPI } from "../runtime/match-runtime.queries.ts";

function deckLookAnswer(prompt: PendingDeckLookPrompt): DeckLookAnswer {
  const tutorCardId = prompt.legalTutorCardIds[0];
  const remaining = prompt.revealedCardIds.filter((id) => id !== tutorCardId);
  const answer: DeckLookAnswer = tutorCardId ? { tutorCardId } : {};

  if (prompt.randomizeRemainingToBottom) {
    // The engine owns the seeded random ordering. The bot chooses only the
    // optional tutor, exactly like a human client.
  } else if (prompt.returnMode === "topOrTrash" || prompt.returnMode === "trash") {
    answer.toTrash = remaining;
  } else if (prompt.returnMode === "topAndBottom") {
    if (remaining.length === 1) {
      answer.toBottom = remaining;
    } else {
      const topHalf = Math.ceil(remaining.length / 2);
      answer.toTop = remaining.slice(0, topHalf);
      answer.toBottom = remaining.slice(topHalf);
    }
  } else if (prompt.remainingDestination) {
    answer.toTop = remaining.slice(0, 1);
    const rest = remaining.slice(1);
    if (prompt.remainingDestination === "trash") answer.toTrash = rest;
    else answer.toBottom = rest;
  } else {
    answer.toBottom = remaining;
  }

  return answer;
}

/**
 * Safety caps that bound the enumerator's DFS when a move's
 * `describeProcedure` produces permutations (select-target, select-mode).
 * These mirror Lorcana's approach — the bot picks the first N candidates
 * in procedure-order and skips the rest. A move with more combinations
 * than the cap still generates N legal candidates, so the bot can at
 * least try one; it just doesn't enumerate exhaustively.
 */
export interface GundamCandidateSearchCaps {
  /** Max different card-ids seeded as the primary input per move. */
  readonly primarySeeds: number;
  /** Max candidates emitted for any single-target `selectTarget` step. */
  readonly singleTargetOptions: number;
  /** Max modes expanded from a `selectMode` step. */
  readonly modeOptions: number;
}

export const DEFAULT_GUNDAM_CANDIDATE_SEARCH_CAPS: GundamCandidateSearchCaps = {
  primarySeeds: 8,
  singleTargetOptions: 8,
  modeOptions: 8,
};

interface WalkContext {
  readonly state: MatchState;
  readonly staticResources: MatchStaticResources;
  readonly playerId: PlayerId;
  readonly caps: GundamCandidateSearchCaps;
  readonly out: GundamBotCandidate[];
  /** Depth guard — describeProcedure shouldn't recurse more than a handful of times in practice. */
  readonly maxDepth: number;
}

/**
 * Return one deterministic, validator-compatible selection for a grouped
 * pending-effect target choice.  `resolveEffect.describeProcedure` exposes a
 * flattened union for the UI's multi-picker, but a single card may be legal
 * for more than one printed clause.  Picking the first N cards from that
 * union can therefore fail `assignTargetsToGroups` even though a legal choice
 * exists (for example: "Choose 1 of your Units and 1 enemy Unit").
 */
function firstGroupedTargetSelection(ctx: WalkContext): readonly string[] | null {
  const g = ctx.state.G as unknown as GundamG;
  const turnPlayerId = (ctx.state.ctx.status.turnPlayer ??
    ctx.state.ctx.status.activePlayer) as unknown as string;
  const pending = priorityHead(g, turnPlayerId);
  if (!pending || pending.controllerId !== (ctx.playerId as unknown as string)) return null;

  const resolution = evaluateLegalTargets(pending, g, buildReadAPI(ctx.state, ctx.staticResources));
  if (!resolution) return null;
  const groups = resolution.groups;

  const picked: string[] = [];
  const used = new Set<string>();
  function chooseGroup(groupIndex: number): boolean {
    if (groupIndex === groups.length) return true;
    const group = groups[groupIndex]!;
    const candidates = group.legalTargetIds.filter((id) => !used.has(id));

    function chooseFromGroup(start: number, remaining: number): boolean {
      if (remaining === 0) return chooseGroup(groupIndex + 1);
      for (let index = start; index <= candidates.length - remaining; index++) {
        const targetId = candidates[index]!;
        used.add(targetId);
        picked.push(targetId);
        if (chooseFromGroup(index + 1, remaining - 1)) return true;
        picked.pop();
        used.delete(targetId);
      }
      return false;
    }

    return chooseFromGroup(0, group.minTargets);
  }

  return chooseGroup(0) ? picked : null;
}

/**
 * DFS the move's procedure, expanding each step into concrete
 * partial-input permutations until we hit a `confirm` (or an empty
 * step array — some moves skip straight to execute-time validation).
 * Emits one candidate per terminal partial-input.
 */
function walkProcedure(
  ctx: WalkContext,
  moveName: GundamMoveName,
  partialInput: Readonly<Record<string, unknown>>,
  depth: number,
): void {
  if (depth > ctx.maxDepth) return;

  const steps = getMoveProcedure(
    ctx.state,
    ctx.staticResources,
    ctx.playerId,
    moveName,
    partialInput,
  );

  // No procedure registered (default single-confirm) OR explicit confirm
  // step: we've reached a terminal. Emit a candidate.
  if (!steps || steps.length === 0 || steps[0]?.kind === "confirm") {
    const candidate = commandToCandidate(moveName, partialInput);
    if (candidate !== null) ctx.out.push(candidate);
    return;
  }

  const step = steps[0];
  if (!step) return;

  if (step.kind === "selectTarget") {
    const { key, multi } = selectTargetInputBinding(moveName, step);
    const candidateIds = step.candidateIds;

    if (multi) {
      // Pending effects may contain several target groups. Preserve their
      // individual filters instead of treating the UI's flattened candidate
      // list as one pool; see `firstGroupedTargetSelection` above.
      if (moveName === "resolveEffect") {
        const grouped = firstGroupedTargetSelection(ctx);
        if (grouped !== null) {
          walkProcedure(ctx, moveName, { ...partialInput, [key]: grouped }, depth + 1);
          return;
        }
      }

      // Multi-select: build a deterministic combination.
      // If partialInput already has selections for this key (from
      // seedPrimaryCardInput), incorporate them and fill up to minTargets
      // with new candidates. Otherwise pick the first minTargets from
      // candidateIds. This avoids the duplicate-candidate bug where
      // every per-card seed overwrites to the same picked array.
      const existing = Array.isArray(partialInput[key])
        ? (partialInput[key] as readonly string[])
        : [];
      if (existing.length >= step.minTargets) {
        walkProcedure(ctx, moveName, partialInput, depth + 1);
      } else {
        const fillIds = candidateIds.filter((id) => !existing.includes(id));
        const needed = Math.max(step.minTargets - existing.length, 0);
        const picked = [...existing, ...fillIds.slice(0, needed)];
        if (picked.length < step.minTargets) return;
        walkProcedure(ctx, moveName, { ...partialInput, [key]: picked }, depth + 1);
      }
      return;
    }

    // Single-target: enumerate each candidate id, up to the cap.
    const slice = candidateIds.slice(0, ctx.caps.singleTargetOptions);
    for (const id of slice) {
      walkProcedure(ctx, moveName, { ...partialInput, [key]: id }, depth + 1);
    }
    return;
  }

  if (step.kind === "selectMode") {
    const binding = selectModeInputBinding(moveName);
    const slice = step.modes.slice(0, ctx.caps.modeOptions);
    for (const mode of slice) {
      walkProcedure(
        ctx,
        moveName,
        { ...partialInput, [binding.key]: binding.coerce(mode.id) },
        depth + 1,
      );
    }
    return;
  }

  if (step.kind === "selectCost") {
    // Cost selection is rare in the current Gundam move set and each
    // shape needs bespoke enumeration. Skip for MVP — the bot will
    // just not submit moves that require it. Logged through the
    // diagnostic sink once that's wired.
    return;
  }
}

export interface EnumerateCandidatesOptions {
  readonly caps?: Partial<GundamCandidateSearchCaps>;
  /**
   * When provided, restricts enumeration to this subset of moves —
   * useful for focused tests that only want candidates for one move.
   */
  readonly moveNameFilter?: readonly GundamMoveName[];
}

/**
 * Build the full list of legal candidates the given player could submit
 * from the current engine state. Wraps `enumerateAvailableMovesDetailed`
 * and fans out each move via `describeProcedure`, collapsing the sim's
 * `pending` input-collection loop into a head-less DFS.
 *
 * Not exhaustive by design: combinatorial shapes (multi-target with
 * many candidates, `selectCost`) are capped or skipped to keep the
 * planner quick. A strategy that wants richer sampling can post-process
 * the output or bypass this helper.
 */
export function enumerateGundamBotCandidates(
  state: MatchState,
  playerId: PlayerId,
  staticResources: MatchStaticResources,
  options: EnumerateCandidatesOptions = {},
): readonly GundamBotCandidate[] {
  if (state.ctx.status.gameEnded) return [];

  const caps: GundamCandidateSearchCaps = {
    ...DEFAULT_GUNDAM_CANDIDATE_SEARCH_CAPS,
    ...options.caps,
  };
  const out: GundamBotCandidate[] = [];
  const ctx: WalkContext = {
    state,
    staticResources,
    playerId,
    caps,
    out,
    maxDepth: 6,
  };

  const available: AvailableMove[] = enumerateAvailableMovesDetailed(
    state,
    playerId,
    staticResources,
  );

  for (const move of available) {
    if (options.moveNameFilter && !options.moveNameFilter.includes(move.moveName)) {
      continue;
    }

    // Setup moves (`chooseFirstPlayer`, `alterHand`) have no
    // `describeProcedure` — their input shape is a simple discrete
    // choice the UI collects via dedicated buttons. Without this
    // special case the generic walker reaches `commandToCandidate`
    // with an empty partial input, which returns null because the
    // required field (`playerId` / `wantsRedraw`) is missing. That
    // silently drops every setup-phase candidate, so the bot
    // plays through `chooseFirstPlayer` when the viewer picks but
    // stalls forever in `mulligan` because its own decision never
    // makes it into the candidate list. Fan out both choices here.
    if (move.moveName === "chooseFirstPlayer") {
      for (const id of state.ctx.playerIds) {
        const candidate = commandToCandidate("chooseFirstPlayer", { playerId: id });
        if (candidate !== null) out.push(candidate);
      }
      continue;
    }
    if (move.moveName === "alterHand") {
      for (const wantsRedraw of [false, true] as const) {
        const candidate = commandToCandidate("alterHand", { wantsRedraw });
        if (candidate !== null) out.push(candidate);
      }
      continue;
    }

    // The projected choice applies trigger ordering (10-1-6-5) before
    // target, activation or modal answers, including simultaneous Bursts.
    if (move.moveName === "resolveEffect") {
      const prompt = buildPendingChoicePrompt(
        state.G as GundamG,
        buildReadAPI(state, staticResources),
        state.ctx.status.turnPlayer ?? state.ctx.status.activePlayer,
      );
      if (prompt && prompt.controllerId !== playerId) continue;
      if (prompt?.kind === "ordering") {
        for (const pendingEffectId of prompt.candidateEffectIds) {
          out.push({ family: "resolveEffect", pendingEffectId });
        }
        continue;
      }
      // The board can combine a "may" and its targets in one prompt.
      // Bots answer the optional first, then select any required targets.
      const optionalIndex =
        prompt?.kind === "optional"
          ? prompt.directiveIndex
          : prompt?.kind === "targetSelection"
            ? prompt.optionalDirectiveIndex
            : undefined;
      if (optionalIndex !== undefined) {
        for (const accepted of [true, false]) {
          out.push({
            family: "resolveEffect",
            optionalAnswers: { [optionalIndex]: accepted },
          });
        }
        continue;
      }
      // Modal options keep their original indexes even when an earlier
      // option has no legal target (GD06-114 and ST12-015).
      if (prompt?.kind === "chooseOne") {
        for (const option of prompt.options) {
          out.push({
            family: "resolveEffect",
            chooseOneAnswers: { [prompt.directiveIndex]: option.index },
          });
        }
        continue;
      }
      if (prompt?.kind === "deckLook") {
        out.push({
          family: "resolveEffect",
          deckLookAnswers: { [prompt.directiveIndex]: deckLookAnswer(prompt) },
        });
        continue;
      }
      // Target selection uses the procedure walker below.
    }

    if (!move.requiresCardSelection) {
      // No card selection → walk from empty partial input.
      walkProcedure(ctx, move.moveName, {}, 0);
      continue;
    }

    // Card-selection move: seed each selectable card id and walk.
    const seeds = move.selectableCardIds.slice(0, caps.primarySeeds);
    for (const cardId of seeds) {
      const seeded = seedPrimaryCardInput(move.moveName, cardId);
      walkProcedure(ctx, move.moveName, seeded, 0);
    }
  }

  return out;
}
