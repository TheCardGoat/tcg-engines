/**
 * The legal action set of one decision in the form a learned policy is
 * trained on: every command the engine validates for the actor, each with its
 * canonical id and its slot in the action space. The OpenSpiel bridge
 * (training) and the engine's learned strategy (inference) both read this, so
 * the same state yields the same actions in the same slots on both sides.
 */
import { DIE_MAX_VALUES, isDieType } from "@tcg/cyberpunk-types";
import { validateCommand } from "../command/processor.ts";
import type { MoveId } from "../moves/index.ts";
import type { PlayerId } from "../types/branded.ts";
import type { MatchState } from "../types/match-state.ts";
import type { FilteredMatchView } from "../view/filter.ts";
import type {
  ChoicePrompt,
  ChooseTargetChoicePrompt,
  PlayerPrompt,
  ScryChoicePrompt,
} from "../view/player-prompt.ts";
import { runResolver } from "../automation/ai-player.ts";
import { scryResolver } from "../automation/resolvers/scry.ts";
import { enumerateCandidateActions, enumerateChoiceActions } from "../automation/search/shared.ts";
import { greedyStrategy } from "../automation/strategies/greedy.ts";
import type { DecisionContext } from "../automation/types.ts";
import {
  ACTION_SPACE_SIZE,
  type ActionEncodingVersion,
} from "../automation/learned/action-space.ts";
import { assignSlots, canonicalAction } from "../automation/learned/canonical-action.ts";

export interface LegalAction {
  move: MoveId;
  args?: Record<string, unknown>;
  canonical: string;
  slot: number;
  /** Concede offered only because ordinary legal-action enumeration failed. */
  harnessConcession?: boolean;
}

type Decision = { move: MoveId; args?: Record<string, unknown> };

export interface LegalActionSource {
  state: MatchState;
  actor: PlayerId;
  prompt: PlayerPrompt;
  view: FilteredMatchView;
  /** Decision contexts for the engine's own resolvers, built fresh per use. */
  context: (purpose: "scry" | "fallback") => DecisionContext;
}

/**
 * Atomic adjustGig effect targets: a gig-die pick and its value form ONE
 * decision that only `resolveAdjustGig` can express (the engine rejects
 * `resolveEffectTarget` for these prompts outright). Enumerated from the
 * actor's own view so hidden information never crosses the boundary.
 */
export function isAtomicAdjustGigChoice(choice: ChoicePrompt): boolean {
  return (
    choice.type === "chooseTarget" &&
    choice.payload.type === "effectTarget" &&
    choice.payload.adjustGig !== undefined
  );
}

function enumerateAtomicAdjustGigActions(
  choice: ChooseTargetChoicePrompt,
  view: FilteredMatchView,
): { move: "resolveAdjustGig"; args: Record<string, unknown> }[] {
  const payload = choice.payload;
  const adjust = payload.adjustGig!;
  const eligible = new Set(payload.eligibleIds ?? []);
  const allowUnchanged =
    adjust.chooseUpTo === true || payload.canDecline === true || (payload.min ?? 0) === 0;
  const maxAmount = Math.max(0, adjust.maxAmount ?? 0);
  const actions: { move: "resolveAdjustGig"; args: Record<string, unknown> }[] = [];
  for (const player of Object.values(view.players)) {
    const gigArea = player.zones.gigArea;
    if (!Array.isArray(gigArea)) continue;
    for (const die of gigArea) {
      if (!eligible.has(die.instanceId) || !isDieType(die.definitionId)) continue;
      const current = die.effectivePower;
      const maxFace = DIE_MAX_VALUES[die.definitionId] ?? current;
      const lowest = adjust.direction === "increase" ? current : Math.max(1, current - maxAmount);
      const highest =
        adjust.direction === "decrease" ? current : Math.min(maxFace, current + maxAmount);
      for (let value = lowest; value <= highest; value++) {
        if (value === current) continue;
        actions.push({
          move: "resolveAdjustGig",
          args: { kind: "adjust", dieId: die.instanceId, value },
        });
      }
    }
  }
  if (allowUnchanged) {
    actions.push({ move: "resolveAdjustGig", args: { kind: "noAdjustment" } });
  }
  return actions;
}

/**
 * Bounded scry enumeration: partitions of the revealed window across the
 * destination options, capped so combinatorial scries cannot flood the legal
 * set; the greedy resolver's assignment is always appended as the final
 * candidate so the scry can never be stranded with zero legal options.
 */
export function enumerateScryActions(
  choice: ScryChoicePrompt,
  ctx: DecisionContext,
): { move: "resolveScry"; args: Record<string, unknown> }[] {
  const destinations = choice.payload.destinations.filter((destination) => !destination.remainder);
  if (!destinations.length) {
    const greedy = scryResolver(choice, ctx);
    return greedy.kind === "command" ? [{ move: "resolveScry", args: greedy.args ?? {} }] : [];
  }
  const MAX_PER_DESTINATION = 8;
  const MAX_TOTAL = 24;
  const perDestination: string[][][] = destinations.map((destination) => {
    const eligible = [...destination.eligibleCardIds].sort();
    const min = destination.min ?? 0;
    const max = Math.min(destination.max ?? eligible.length, eligible.length);
    const subsets: string[][] = [];
    const visit = (start: number, selected: string[]) => {
      if (subsets.length >= MAX_PER_DESTINATION) return;
      if (selected.length >= min && selected.length <= max) subsets.push([...selected]);
      if (selected.length >= max) return;
      for (let index = start; index < eligible.length; index++) {
        selected.push(eligible[index]!);
        visit(index + 1, selected);
        selected.pop();
        if (subsets.length >= MAX_PER_DESTINATION) return;
      }
    };
    visit(0, []);
    return subsets;
  });
  let combos: string[][][] = [[]];
  for (const subsets of perDestination) {
    const next: string[][][] = [];
    for (const partial of combos) {
      for (const subset of subsets) {
        next.push([...partial, subset]);
        if (next.length >= MAX_TOTAL) break;
      }
      if (next.length >= MAX_TOTAL) break;
    }
    combos = next;
    if (combos.length >= MAX_TOTAL) break;
  }
  combos = combos.slice(0, MAX_TOTAL);
  const actions = combos.map((assignment) => ({
    move: "resolveScry" as const,
    args: {
      destinations: assignment.map((cardIds, index) => ({
        zone: destinations[index]!.zone,
        cardIds,
      })),
    } as Record<string, unknown>,
  }));
  // Always offer the greedy resolver's assignment as the final candidate so a
  // capped enumeration can never strand the scry with zero legal options.
  const greedy = scryResolver(choice, ctx);
  if (greedy.kind === "command") {
    actions.push({ move: "resolveScry", args: greedy.args ?? {} });
  }
  return actions;
}

/** Every concrete command the prompt suggests, before the engine validates them. */
export function enumerateCandidateDecisions(source: LegalActionSource): Decision[] {
  const { prompt } = source;
  const choice = prompt.choice;
  if (!choice) {
    return enumerateCandidateActions(prompt).map((action) => ({
      move: action.move,
      args: action.args,
    }));
  }
  if (choice.type === "scry") {
    return enumerateScryActions(choice, source.context("scry"));
  }
  if (isAtomicAdjustGigChoice(choice)) {
    return enumerateAtomicAdjustGigActions(choice as ChooseTargetChoicePrompt, source.view);
  }
  return enumerateChoiceActions(choice).map((action) => ({
    move: action.move,
    args: action.args,
  }));
}

/**
 * The actor's validated legal actions with stable slots. Encoding version 2
 * keeps every legacy slot whose canonical id is unchanged, so a policy trained
 * on version 1 rows still finds them where it expects them.
 */
export function materializeLegalActions(
  source: LegalActionSource,
  actionEncodingVersion: ActionEncodingVersion = 1,
  actionSpaceSize: number = ACTION_SPACE_SIZE,
): LegalAction[] {
  if (actionEncodingVersion === 2) {
    const fixedSlots = new Map<string, number>();
    const seen = new Set<string>();
    const entries: LegalAction[] = [];
    for (const entry of materializeLegalActions(source, 1, actionSpaceSize)) {
      const canonical = canonicalAction(source.state, entry.move, entry.args, 2, source.actor);
      if (seen.has(canonical)) continue;
      seen.add(canonical);
      if (canonical === entry.canonical) fixedSlots.set(canonical, entry.slot);
      entries.push({ ...entry, canonical });
    }
    assignEntries(entries, actionSpaceSize, fixedSlots);
    return entries;
  }

  const { state, actor, prompt } = source;
  const entries: LegalAction[] = [];
  const seen = new Set<string>();
  const pushCandidate = (decision: Decision): void => {
    const probe = validateCommand(
      state,
      {
        commandID: `legal-probe:${entries.length}`,
        move: decision.move,
        ...(decision.args ? { input: { args: decision.args } } : {}),
      },
      actor,
    );
    if (!probe.valid) return;
    const canonical = canonicalAction(
      state,
      decision.move,
      decision.args,
      actionEncodingVersion,
      actor,
    );
    if (seen.has(canonical)) return;
    seen.add(canonical);
    entries.push({ move: decision.move, args: decision.args, canonical, slot: 0 });
  };
  for (const decision of enumerateCandidateDecisions(source)) pushCandidate(decision);
  if (!entries.length) {
    if (prompt.choice) {
      // The view-free enumerator produced nothing the engine validates; the
      // engine's own resolver — the code the in-house bots run — is the
      // authority for those choice shapes.
      const decision = runResolver(prompt.choice, greedyStrategy, source.context("fallback"));
      if (decision.kind === "command") pushCandidate(decision);
    } else if (prompt.availableMoves.some((move) => move.moveId === "concede")) {
      // A non-terminal sequential state must offer at least one action.
      // Concede is always a legal escape hatch.
      pushCandidate({ move: "concede" });
      if (entries[0]) entries[0].harnessConcession = true;
    }
  }
  assignEntries(entries, actionSpaceSize);
  return entries;
}

function assignEntries(
  entries: LegalAction[],
  actionSpaceSize: number,
  fixedSlots?: ReadonlyMap<string, number>,
): void {
  const { slots } = assignSlots(
    entries.map((entry) => entry.canonical),
    actionSpaceSize,
    fixedSlots,
  );
  entries.forEach((entry, index) => {
    entry.slot = slots[index]!;
  });
}
