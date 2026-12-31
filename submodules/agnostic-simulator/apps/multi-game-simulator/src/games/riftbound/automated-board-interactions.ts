import type { RefObject } from "react";
import { m } from "../../i18n/messages";
import type { LocalizedString } from "../../paraglide/runtime.js";
import type { DamagePriorityChoice, DamagePriorityProgress } from "./damage-priority-choice";
import type { DamageBadge } from "./showdown-view";
import {
  applyAction,
  paymentActionDrafts,
  planRunePayment,
  type Action,
  type CombatDamagePreview,
  type GameState,
  type FinalizationChoices,
  type Location,
  type PlayerId,
} from "@tcg/riftbound-engine";
import type { RiftboundActionState } from "./card-availability";

/** Keep both funding modes on the first page in a large rune bank. The board
 * still queries each individual card when the player selects a specific rune. */
export function* boardActionDrafts(state: GameState, player: PlayerId) {
  const prompt = state.prompt;
  if (
    !prompt ||
    ![
      "targets",
      "finalizePlay",
      "effectPayment",
      "replacementPayment",
      "equipPayment",
      "payEnergy",
      "payPower",
    ].includes(prompt.type)
  ) {
    yield* paymentActionDrafts(state, player);
    return;
  }
  const offered = new Set<string>();
  const key = (action: Extract<Action, { type: "rune" }>) =>
    `${state.cards[action.card]?.cardId}:${action.mode}`;
  for (const action of paymentActionDrafts(state, player, {
    accepts: (candidate) => candidate.type !== "rune" || !offered.has(key(candidate)),
  })) {
    if (action.type === "rune") offered.add(key(action));
    yield action;
  }
}

interface DamageConfirmation {
  confirmationLabel: LocalizedString;
  confirmationHint: string;
  disabled: boolean;
}

export function damageConfirmation({
  local,
  submitting,
  editingDisabled,
  preview,
  progress,
}: {
  local: boolean;
  submitting: boolean;
  editingDisabled: boolean;
  preview?: CombatDamagePreview;
  progress?: DamagePriorityProgress;
}): DamageConfirmation {
  if (!local)
    return {
      confirmationLabel: m.opponent_assigning(),
      confirmationHint: m.opponent_is_assigning_damage(),
      disabled: true,
    };
  if (submitting)
    return {
      confirmationLabel: m.assigning(),
      confirmationHint: m.submitting_damage_assignment(),
      disabled: true,
    };
  if (preview?.status === "invalid")
    return {
      confirmationLabel: m.check_damage_order(),
      confirmationHint: preview.reason,
      disabled: true,
    };
  if (editingDisabled || !preview)
    return {
      confirmationLabel: m.assignment_paused(),
      confirmationHint: m.damage_assignment_unavailable(),
      disabled: true,
    };
  if (progress && !progress.complete)
    return progress.assigned.length
      ? {
          confirmationLabel: m.pick_next_unit(),
          confirmationHint: m.choose_next_unit_for_damage(),
          disabled: true,
        }
      : {
          confirmationLabel: m.pick_first_unit(),
          confirmationHint: m.choose_first_unit_for_damage(),
          disabled: true,
        };
  return {
    confirmationLabel: m.assign_damage(),
    confirmationHint:
      preview.status === "choice" ? m.confirm_order_choose_replacement() : m.confirm_damage_shown(),
    disabled: false,
  };
}

export interface SplitAllocation {
  readonly position: number;
  readonly amount: number;
}

/** Native commands remain separate from the assisted tabletop's manual mutations. */
export interface RiftboundBoardInteraction {
  /** Projected zone of the current showdown; presentation only. */
  activeBattlefield?: "play" | "battlefieldTwo" | "battlefieldThree";
  /** Local positions only; costs and rules run once on confirmation. */
  movePreview?: { cards: readonly string[]; zone: "play" | "battlefieldTwo" | "battlefieldThree" };
  movePlan?: { count: number; disabled: boolean; confirm: () => void; cancel: () => void };
  readonly targetNumber?: (id: string) => number | undefined;
  readonly activationLabel?: (id: string) => string | undefined;
  readonly markFor?: (id: string) => string | undefined;
  readonly splitDamage?: ReadonlyMap<string, SplitAllocation>;
  readonly targetingStep?: number;
  readonly candidateLabel?: string;
  readonly locationLabel?: string;
  readonly handChoiceLabel?: string;
  /** Prompt/priority owner, never inferred from turn ownership. */
  decisionOwner?: string;
  /** Showdown Focus, independently of the current decision or turn. */
  focusOwner?: PlayerId;
  showdownUi?: boolean;
  combat?: { zone: string; yours?: number; theirs?: number };
  damageBadges?: ReadonlyMap<string, DamageBadge>;
  damagePreview?: boolean;
  damageFirstUnit?: string;
  damageOrderPositions?: ReadonlyMap<string, number>;
  damageBoardControls?: DamageConfirmation & {
    zone: string;
    group?: DamagePriorityChoice["group"];
    ordered: boolean;
    damage: number;
    changed: boolean;
    progress?: DamagePriorityProgress;
    editingDisabled: boolean;
    detailsOpen: boolean;
    detailsButtonRef: RefObject<HTMLButtonElement | null>;
    toggleDetails?: () => void;
    confirm: () => void;
    reset: () => void;
    moveToPosition: (id: string, position: number) => void;
  };
  formationRanks?: ReadonlyMap<string, number>;
  advance?: { label: string; disabled: boolean; run: () => void };
  paying?: boolean;
  handSource?: string;
  dragSource?: string;
  /** Cosmetic relocation into the private aiming stage; the engine still owns the hand. */
  stagedSource?: string;
  playAndHold?: { available: (id: string) => boolean; run: (id: string) => boolean };
  paymentPreference?: { automatic: boolean; onChange: (automatic: boolean) => void };
  selectedIds: ReadonlySet<string>;
  candidateIds: ReadonlySet<string>;
  actionState: (id: string) => RiftboundActionState | undefined;
  canDrag: (id: string) => boolean;
  hiddenDestination?: string;
  hiddenPreview?: { card: string; intent: "play" | "hide"; rotation: 0 | 90 };
  dropLabel?: (target: string) => string | undefined;
  splitHiddenDrop?: (target: string) => boolean;
  /** Legal drag targets that have no persistent card or zone on the mat. */
  chainDrops?: readonly { id: string; card: string; controller: string; target?: string }[];
  dropChoices?: readonly { target: string; label: string }[];
  hiddenInspection?: (id: string) => { status?: string; play?: () => void } | undefined;
  canDrop: (target: string) => boolean;
  onCard: (id: string, additive?: boolean) => boolean;
  onZone: (target: string) => boolean;
  onDrop: (
    id: string,
    target: string,
    options?: { intent?: "play" | "hide"; quickMove?: boolean },
  ) => boolean;
  onDragStart: (id: string) => void;
  onDragCancel?: () => void;
}

/**
 * A battlefield drop matches every move draft aimed at that destination — the
 * engine advertises a full-formation draft beside each solo draft. Resolve the
 * drop to the dragged unit alone unless the matched drafts are not all moves.
 */
export function resolveMoveDrop(
  state: GameState,
  actions: readonly Action[],
  target: string,
  dragged: string,
): Extract<Action, { type: "move" }> | undefined {
  if (!actions.length) return;
  const location = automatedBoardLocation(state, target);
  if (!location) return;
  const moves = actions.filter(
    (action): action is Extract<Action, { type: "move" }> =>
      action.type === "move" && action.destination === location,
  );
  if (moves.length !== actions.length) return;
  return (
    moves.find((action) => action.cards.length === 1 && action.cards[0] === dragged) ?? moves[0]
  );
}

export function automatedBoardLocation(state: GameState, target: string) {
  if (target === "zone:p1:base") return "p1:base";
  if (target === "zone:p2:base") return "p2:base";
  const index = [
    "zone:shared:play",
    "zone:shared:battlefieldTwo",
    "zone:shared:battlefieldThree",
  ].indexOf(target);
  return index < 0 ? undefined : state.battlefields[index]?.id;
}

export function actionSource(action: Action, id: string) {
  return (
    ("card" in action && action.card === id) ||
    (action.type === "move" && action.cards.includes(id))
  );
}

export function actionAtDrop(
  state: GameState,
  action: Action,
  target: string,
  viewerId: PlayerId = "p1",
) {
  if (action.type === "rune") return target === `rune:${action.mode}`;
  const location = automatedBoardLocation(state, target);
  if (location) {
    if (action.type === "move") return action.destination === location;
    if (action.type === "play" || action.type === "hide")
      return (action.location ?? `${viewerId}:base`) === location;
    if (action.type === "chooseLocation") return action.location === location;
    if ("targets" in action) return !!action.targets?.some((group) => group.includes(location));
  }
  const card = target.startsWith("attach:") ? target.slice(7) : undefined;
  return !!card && "targets" in action && !!action.targets?.some((group) => group.includes(card));
}

export interface AutomatedCardQuery {
  viewerId?: PlayerId;
  intent?: "hide" | "play";
  affordableOnly?: boolean;
  limit?: number;
  target?: string;
  /** Completed groups retain their printed roles; only the active group is a partial set. */
  targetGroups?: readonly (readonly string[])[];
  pickedTargets?: readonly string[];
  completeTargets?: boolean;
  finalization?: FinalizationChoices;
  destinations?: readonly Location[];
  costs?: readonly (readonly string[])[];
  pickedCost?: readonly string[];
}
const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/** Filter before paging so each new step can reach continuations beyond the original page. */
export function automatedCardActions(state: GameState, id: string, query: AutomatedCardQuery = {}) {
  const {
    viewerId = "p1",
    limit = 40,
    target,
    targetGroups = [],
    pickedTargets = [],
    completeTargets,
    finalization,
    costs = [],
    pickedCost = [],
  } = query;
  const accepts = (action: Action): boolean => {
    const remakesSource =
      action.type === "remakeChoices" &&
      state.prompt?.type === "spellChoices" &&
      state.chain.find((item) => item.spell === id)?.id === state.prompt.chainItem;
    if (
      (query.intent && action.type !== query.intent) ||
      (!actionSource(action, id) && !remakesSource) ||
      (target && !actionAtDrop(state, action, target, viewerId))
    )
      return false;
    if (targetGroups.length || pickedTargets.length || completeTargets) {
      if (!("targets" in action)) return false;
      const groups = action.targets ?? [];
      if (
        targetGroups.some((group, index) => !sameSet(group, groups[index] ?? [])) ||
        groups.length < targetGroups.length ||
        pickedTargets.some((target) => !groups[targetGroups.length]?.includes(target)) ||
        (completeTargets && groups.length !== targetGroups.length)
      )
        return false;
    }
    if (
      query.destinations?.length &&
      (!("destinations" in action) ||
        query.destinations.some((location, index) => action.destinations?.[index] !== location))
    )
      return false;
    if (
      costs.length &&
      (!("costs" in action) ||
        costs.some(
          (group, index) => !action.costs?.[index] || !sameSet(group, action.costs[index]),
        ))
    )
      return false;
    if (
      pickedCost.length &&
      (!("costs" in action) ||
        pickedCost.some((card) => !action.costs?.[costs.length]?.includes(card)))
    )
      return false;
    if (
      finalization &&
      ((action.type !== "play" && action.type !== "remakeChoices") ||
        JSON.stringify(action.modes ?? []) !== JSON.stringify(finalization.modes ?? []) ||
        (action.type === "play" &&
          JSON.stringify(action.repeat ?? []) !== JSON.stringify(finalization.repeat ?? [])))
    )
      return false;
    return true;
  };
  const actions: Action[] = [];
  for (const action of paymentActionDrafts(state, viewerId, { accepts })) {
    if (
      query.affordableOnly &&
      (action.type === "hide" || action.type === "play") &&
      planRunePayment(state, viewerId, action).status !== "ready"
    )
      continue;
    if (actions.length === limit) return { actions, more: true };
    actions.push(action);
  }
  return { actions, more: false };
}

export function automatedAdvanceAction(
  state: GameState,
  viewerId: PlayerId = "p1",
): Action | undefined {
  if (state.prompt || state.phase === "mulligan" || state.winner || state.priority !== viewerId)
    return;
  const action: Action =
    state.showdown || state.chain.length ? { type: "pass" } : { type: "endTurn" };
  return applyAction(state, viewerId, action).ok ? action : undefined;
}
