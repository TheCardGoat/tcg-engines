import { RiftboundTargetChoices } from "./RiftboundPromptEditor";
import { previewPlayPrice } from "@tcg/riftbound-engine";
import { RiftboundRuneChoice } from "./RiftboundRuneChoice";
import { matchCardName, matchRulesText } from "./match-card-text";
import { choiceLabel } from "./choice-label";
import { m } from "../../i18n/messages";
import { riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import {
  X,
  Trash2,
  SkipForward,
  ArrowRight,
  Check,
  CheckCheck,
  Crosshair,
  Hand,
} from "lucide-react";
import { riftboundDecider } from "./practice";
import { RiftboundMovePopover } from "./RiftboundMovePopover";
import { RiftboundBoardDecisionAnchors } from "./RiftboundBoardDecisionAnchors";
import { riftboundDecisionEntities } from "./RiftboundActionSummary";
import { RiftboundFunding } from "./RiftboundFunding";
import { RiftboundDecisionLayer, RiftboundDecisionTray } from "./RiftboundDecisionTray";
import { RiftboundRulesText } from "./RiftboundRulesText";
import { moveShowdownTiming } from "./move-showdown-timing";
import { RiftboundTimingIndicator } from "./RiftboundTimingIndicator";
import { RiftboundUnitCount } from "./RiftboundUnitCount";
import { RiftboundPrimaryButton } from "./RiftboundPrimaryButton";
import { IconArrowBackUp } from "@tabler/icons-react";
import { DecisionOptions } from "@tcg/simulator-ui/components/DecisionControls";
import { type CardStageRect } from "@tcg/simulator-ui";
import { type DraftSpellStage } from "./AutomatedSpellFocus";
import { projectRiftboundPractice } from "./practice-projection";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button, Tooltip } from "@mantine/core";
import { motion } from "motion/react";
import { useReducedMotion } from "@mantine/hooks";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  applyAction,
  might,
  planRunePayment,
  keyword,
  previewCombatDamage,
  combatDamagePlans,
  damageRanks,
  playAbility,
  linkedTargetCandidates,
  targetMinimum,
  targetMaximum,
  finalizationOptions,
  type FinalizationChoices,
  type Location,
  priorityPreferences,
  type Action,
  type GameState,
} from "@tcg/riftbound-engine";
import { RiftboundPrioritySettings } from "./RiftboundPrioritySettings";
import { RiftboundPriorityControls } from "./RiftboundPriorityControls";
import {
  actionChoiceLabel,
  paymentAmountChoices,
  RiftboundActionOptions,
  RiftboundPromptChoice,
} from "./RiftboundActionChoices";
import { HiddenActionChoices } from "./HiddenActionChoices";
import { HumanActionControls } from "./HumanActionControls";
import { RiftboundPassTimerButton } from "./RiftboundPassTimer";
import { usePassTimer, type RiftboundPassTimerControl } from "./use-auto-pass-timer";
import {
  immediatePromptChoice,
  initialPromptDraft,
  promptUsesDirectSelection,
} from "./interaction-inventory";
import { usePaymentPreview } from "./use-payment-preview";
import { useCardAvailability } from "./use-card-availability";
import { humanDecisionDescription } from "./human-decision";
import {
  damageConfirmation,
  actionAtDrop,
  automatedAdvanceAction,
  automatedBoardLocation,
  automatedCardActions,
  resolveMoveDrop,
  type RiftboundBoardInteraction,
  type SplitAllocation,
} from "./automated-board-interactions";
import "./automated-board.css";
import { RiftboundShowdownHud } from "./RiftboundShowdownHud";
import { damageUnitLabels } from "./damage-unit-labels";
import {
  damagePriorityChoice,
  pickDamagePriority,
  reorderDamagePriority,
  type DamagePriorityProgress,
} from "./damage-priority-choice";
import { damageBadges, changeDamageOutcome, showdownView } from "./showdown-view";
import { useSimulatorAudio } from "../../simulator/audio";

type MovePlan = {
  state: GameState;
  action: Extract<Action, { type: "move" }>;
  zone: "play" | "battlefieldTwo" | "battlefieldThree";
  confirmed?: boolean;
};

function eligibleMovers({ state, action }: MovePlan, viewerId: "p1" | "p2") {
  const eligible = new Set(action.cards);
  for (const card of Object.values(state.cards)) {
    if (
      card.controller === viewerId &&
      card.zone === "board" &&
      !eligible.has(card.id) &&
      getGameplayCard(card.cardId).kind === "unit" &&
      applyAction(state, viewerId, { ...action, cards: [...action.cards, card.id] }).ok
    )
      eligible.add(card.id);
  }
  return eligible;
}

type Selection = {
  state: GameState;
  source?: string;
  target?: string;
  pickedTargets?: string[];
  targetGroups?: string[][];
  destinations?: Location[];
  targetsConfirmed?: boolean;
  remaking?: boolean;
  intent?: "play" | "hide";
  droppedAt?: string;
  previewIntent?: "play" | "hide";
  finalization?: FinalizationChoices;
  costs?: string[][];
  pickedCost?: string[];
  origin?: CardStageRect;
  pointer?: { left: number; top: number };
  returning?: boolean;
  draft: Action | null;
  limit: number;
  automatic?: boolean;
  moving?: string[];
  selectingGroup?: boolean;
  targetGroup?: number;
  customPayment?: boolean;
  gesture?: "drag" | "drop";
  damageProgress?: DamagePriorityProgress;
};

function stageOrigin(id: string, handOnly = false): CardStageRect | undefined {
  if (typeof document === "undefined") return;
  const escaped = CSS.escape(id);
  const node =
    (!handOnly && document.querySelector(`[data-riftbound-dragged-card="${escaped}"]`)) ||
    document.querySelector(`[data-riftbound-card="${escaped}"] .riftbound-hand-face`);
  const rect = node?.getBoundingClientRect();
  return rect?.width
    ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
    : undefined;
}

/** Gestures produce native actions. The manual tabletop dispatcher stays locked. */
export function useAutomatedBoard({
  state,
  disabled: externallyDisabled,
  viewerId = "p1",
  priorityDisabled = externallyDisabled,
  actions,
  more,
  onMore,
  onAction: commitAction,
  onPayment: commitPayment,
  takeback,
  autoPassTimer = false,
  preserveDamageChoice = false,
  generation,
}: {
  state: GameState;
  viewerId?: "p1" | "p2";
  disabled: boolean;
  priorityDisabled?: boolean;
  actions: Action[];
  more: boolean;
  onMore: () => void;
  onAction: (action: Action, options?: { automatic?: boolean }) => boolean;
  takeback?: { run: () => void; disabled: boolean };
  /** Practice tables time open response/focus windows and pass them when idle. */
  autoPassTimer?: boolean;
  preserveDamageChoice?: boolean;
  generation?: number;
  onPayment: (actions: readonly Action[]) => boolean;
}) {
  // Consumer loading flags cannot grant permission to act for the other player.
  const disabled = externallyDisabled || !!state.winner || riftboundDecider(state) !== viewerId;
  const [playAndHold, setPlayAndHold] = useState(false);
  const autoDamage = useRef<GameState | undefined>(undefined);
  const failedAutoDamage = useRef<GameState | undefined>(undefined);
  const lastPointer = useRef<{ left: number; top: number } | undefined>(undefined);
  useEffect(() => {
    const remember = (event: PointerEvent) => {
      lastPointer.current = { left: event.clientX, top: event.clientY };
    };
    window.addEventListener("pointermove", remember, true);
    window.addEventListener("pointerdown", remember, true);
    window.addEventListener("pointerup", remember, true);
    return () => {
      window.removeEventListener("pointermove", remember, true);
      window.removeEventListener("pointerdown", remember, true);
      window.removeEventListener("pointerup", remember, true);
    };
  }, []);
  const withHold = (action: Action): Action =>
    playAndHold && (action.type === "play" || action.type === "activate")
      ? { ...action, holdPriority: true }
      : action;
  const onAction = (action: Action) => {
    const automatic = action.type === "assignDamage" && autoDamage.current === state;
    const accepted = automatic
      ? commitAction(withHold(action), { automatic: true })
      : commitAction(withHold(action));
    if (!accepted && autoDamage.current === state) {
      failedAutoDamage.current = state;
      autoDamage.current = undefined;
    }
    if (accepted && (action.type === "play" || action.type === "activate")) setPlayAndHold(false);
    return accepted;
  };
  const onPayment = (actions: readonly Action[]) => {
    const accepted = commitPayment(actions.map(withHold));
    if (accepted) setPlayAndHold(false);
    return accepted;
  };
  const sourceActionState = useCardAvailability(state, disabled, viewerId);
  const prefersReduced = useReducedMotion();
  const { settings } = useSimulatorSettings();
  const reduced = prefersReduced || settings.animationSpeed === "off";
  const [automaticPayment, setAutomaticPayment] = useState(true);
  const [stored, setStored] = useState<Selection>();
  const [storedMove, setStoredMove] = useState<MovePlan>();
  const movePlan = storedMove?.state === state && !storedMove.confirmed ? storedMove : undefined;
  // Keep the preview through the presentation queue after a successful commit.
  // It stops applying as soon as any unit leaves this destination or the turn changes.
  const movePreview =
    movePlan ??
    (storedMove?.confirmed &&
    (storedMove.state === state ||
      (storedMove.state.turn === state.turn &&
        storedMove.action.cards.every(
          (id) => state.cards[id]?.location === storedMove.action.destination,
        )))
      ? storedMove
      : undefined);
  const [dropIssue, setDropIssue] = useState<{ state: GameState; message: string }>();
  const prompt = state.prompt?.player === viewerId ? state.prompt : undefined;
  const damageDetailsKey = useMemo(() => {
    if (state.prompt?.type !== "damage" || !state.showdown) return;
    const start = state.events.findLast((event) => event.type === "showdown");
    return [
      generation,
      state.turn,
      state.showdown.location,
      state.showdown.attacker,
      start?.sequence,
    ].join("/");
  }, [state, generation]);
  const [damageDetailsFor, setDamageDetailsFor] = useState<string>();
  useEffect(() => {
    setDamageDetailsFor((open) => (open === damageDetailsKey ? open : undefined));
  }, [damageDetailsKey]);
  const damageDetailsButton = useRef<HTMLButtonElement>(null);
  const damagePlans = useMemo(
    () =>
      prompt?.type === "damage" && prompt.player === viewerId
        ? combatDamagePlans(state, viewerId)
        : undefined,
    [state, viewerId],
  );
  const damagePriority = useMemo(
    () => damagePlans && damagePriorityChoice(state, viewerId, damagePlans),
    [state, viewerId, damagePlans],
  );
  const unitLabels = useMemo(
    () =>
      prompt?.type === "damage" && prompt.player === viewerId
        ? damageUnitLabels(state, prompt.targets)
        : undefined,
    [state, prompt, viewerId],
  );
  const suggestedDamageOrder = damagePlans?.plans[0]?.order;
  const firstAction = actions[0];
  const promptDraft = useMemo(
    () =>
      suggestedDamageOrder
        ? { type: "assignDamage" as const, order: suggestedDamageOrder }
        : prompt
          ? initialPromptDraft(state, firstAction)
          : null,
    [state, firstAction, suggestedDamageOrder, prompt],
  );
  const selection: Selection =
    stored?.state === state ? stored : { state, draft: promptDraft, limit: 40 };
  const pendingSpell =
    state.prompt?.type === "finalizePlay" &&
    state.prompt.player === viewerId &&
    getGameplayCard(state.prompt.pending.original.cardId).kind === "spell"
      ? state.prompt.pending.card
      : undefined;
  const remakingItem =
    state.prompt?.type === "spellChoices" && selection.remaking
      ? state.chain.find(
          (item) => state.prompt?.type === "spellChoices" && item.id === state.prompt.chainItem,
        )
      : undefined;
  const managedSpell = pendingSpell ?? remakingItem?.spell;
  const source = selection.source ?? managedSpell;
  const isHiddenSource = (id: string) => {
    const card = state.cards[id];
    return (
      !!card &&
      card.controller === viewerId &&
      (card.zone === "hand" || card.zone === "champion") &&
      !!keyword(state, card, "hidden")
    );
  };
  const hiddenChoice = !!source && !state.prompt && isHiddenSource(source) && !selection.intent;
  const hiddenOptions = useMemo(() => {
    if (!source || (!hiddenChoice && selection.intent !== "hide")) return;
    const hides = automatedCardActions(state, source, {
      viewerId,
      intent: "hide",
      affordableOnly: true,
    }).actions.filter((a) => a.type === "hide");
    const plays = automatedCardActions(state, source, {
      viewerId,
      intent: "play",
      affordableOnly: true,
      limit: 1,
    });
    return { hides, plays };
  }, [source, hiddenChoice, state, selection.intent, viewerId]);
  const isPreparingSpell = (id: string) => {
    const card = state.cards[id];
    return (
      !!card &&
      !(id === source && (selection.intent === "hide" || hiddenChoice)) &&
      (card.zone === "hand" || id === managedSpell) &&
      getGameplayCard(card.cardId).kind === "spell"
    );
  };
  const stagingZone = (target: string) => !!automatedBoardLocation(state, target);
  // Uncommitted targeting is private to the caster. Public focus takes over after play.
  const stagedDraft = useMemo(() => {
    const card = source ? state.cards[source] : undefined;
    if (
      !card ||
      hiddenChoice ||
      selection.intent === "hide" ||
      (card.zone !== "hand" && source !== managedSpell) ||
      selection.gesture === "drag" ||
      getGameplayCard(card.cardId).kind !== "spell"
    )
      return null;
    return { board: projectRiftboundPractice(state, viewerId), id: card.id };
  }, [state, source, managedSpell, selection.gesture, selection.intent, hiddenChoice, viewerId]);
  const [surface, setSurface] = useState<HTMLElement | null>(null);
  const [anchor, setAnchor] = useState<{ left: number; top: number }>();
  useLayoutEffect(() => {
    if (!source || (!hiddenChoice && selection.intent !== "hide")) {
      setAnchor(undefined);
      return;
    }
    const place = () => {
      const card = [...document.querySelectorAll<HTMLElement>("[data-riftbound-card]")].find(
        (node) => node.dataset.riftboundCard === source && node.getBoundingClientRect().width > 0,
      );
      const parent = surface?.offsetParent;
      if (!surface || !(parent instanceof HTMLElement)) return;
      if (selection.droppedAt && selection.pointer) {
        const bounds = parent.getBoundingClientRect();
        const x = selection.pointer.left - bounds.left;
        const y = selection.pointer.top - bounds.top;
        const gap = 6;
        const top =
          y + gap + surface.offsetHeight <= bounds.height - gap
            ? y + gap
            : y - surface.offsetHeight - gap;
        setAnchor({
          left: Math.max(
            gap,
            Math.min(x - surface.offsetWidth / 2, bounds.width - surface.offsetWidth - gap),
          ),
          top: Math.max(gap, Math.min(top, bounds.height - surface.offsetHeight - gap)),
        });
        return;
      }
      if (selection.droppedAt) {
        const field = (parent.closest(".riftbound-tabletop") ?? parent).querySelector<HTMLElement>(
          `[data-hidden-destination="${CSS.escape(selection.droppedAt)}"]`,
        );
        if (field) {
          const bounds = parent.getBoundingClientRect();
          const rect = field.getBoundingClientRect();
          const left = rect.left - bounds.left + (rect.width - surface.offsetWidth) / 2;
          const below = rect.bottom - bounds.top + 5;
          const top =
            below + surface.offsetHeight <= bounds.height - 6
              ? below
              : rect.top - bounds.top - surface.offsetHeight - 5;
          setAnchor({
            left: Math.max(6, Math.min(left, bounds.width - surface.offsetWidth - 6)),
            top: Math.max(6, Math.min(top, bounds.height - surface.offsetHeight - 6)),
          });
          return;
        }
      }
      if (!card) return;
      const origin = parent.getBoundingClientRect(),
        from = card.getBoundingClientRect(),
        menu = surface.getBoundingClientRect();
      const right = from.right - origin.left + 12;
      setAnchor({
        left: Math.max(
          12,
          Math.min(
            right + menu.width < origin.width - 12
              ? right
              : from.left - origin.left - menu.width - 12,
            origin.width - menu.width - 12,
          ),
        ),
        top: Math.max(
          12,
          Math.min(
            from.top - origin.top + (from.height - menu.height) / 2,
            origin.height - menu.height - 12,
          ),
        ),
      });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [
    surface,
    source,
    state,
    hiddenChoice,
    selection.automatic,
    selection.gesture,
    selection.intent,
    selection.droppedAt,
    selection.pointer,
  ]);
  const dropCache = useMemo(
    () => new Map<string, boolean>(),
    [state, source, selection.moving, selection.intent, viewerId],
  );
  const playSourceAbility =
    !remakingItem && source && state.cards[source]
      ? playAbility(state, state.cards[source])
      : undefined;
  const sourceAbility = remakingItem
    ? (remakingItem.choiceTemplate ?? remakingItem.ability)
    : playSourceAbility;
  const needsFinalization =
    !!source &&
    isPreparingSpell(source) &&
    (!state.prompt || !!managedSpell) &&
    !!(sourceAbility?.modes?.length || (!remakingItem && sourceAbility?.repeat?.length));
  const choosingFinalization = needsFinalization && !selection.finalization;
  const finalizationChoices = useMemo(() => {
    const options: FinalizationChoices[] = [];
    if (!sourceAbility || !choosingFinalization) return { options, more: false };
    for (const choice of finalizationOptions(
      sourceAbility,
      remakingItem ? (remakingItem.repeat ?? []) : undefined,
    )) {
      if (
        !source ||
        !automatedCardActions(state, source, { viewerId, limit: 1, finalization: choice }).actions
          .length
      )
        continue;
      if (options.length === selection.limit) return { options, more: true };
      options.push(choice);
    }
    return { options, more: false };
  }, [state, source, sourceAbility, remakingItem, choosingFinalization, selection.limit, viewerId]);
  const cardRoutes = useMemo(
    () =>
      source
        ? automatedCardActions(state, source, {
            viewerId,
            intent: selection.intent,
            limit: selection.limit,
            finalization: selection.finalization,
          })
        : null,
    [state, source, selection.limit, selection.finalization, selection.intent, viewerId],
  );
  const sourceRoutes = cardRoutes ?? { actions, more };
  const query = (id: string, limit = 40, target?: string) => {
    if (id === source && !sourceRoutes.more) {
      const matches = target
        ? sourceRoutes.actions.filter((action) => actionAtDrop(state, action, target, viewerId))
        : sourceRoutes.actions;
      return { actions: matches.slice(0, limit), more: matches.length > limit };
    }
    return automatedCardActions(state, id, {
      viewerId,
      limit,
      target,
      intent: id === source ? selection.intent : undefined,
      finalization: id === source ? selection.finalization : undefined,
    });
  };
  const canFailPendingPlay = useMemo(
    () => !!pendingSpell && applyAction(state, viewerId, { type: "cancelPlay" }).ok,
    [state, pendingSpell, viewerId],
  );
  const targetGroups = selection.targetGroups ?? [];
  const targetStep = targetGroups.length;
  const groupRoutes = source
    ? automatedCardActions(state, source, {
        viewerId,
        limit: selection.limit,
        intent: selection.intent,
        target: selection.target,
        targetGroups,
        finalization: selection.finalization,
        costs: selection.costs,
        destinations: selection.destinations,
      })
    : sourceRoutes;
  const choices = source
    ? automatedCardActions(state, source, {
        viewerId,
        limit: selection.limit,
        intent: selection.intent,
        target: selection.target,
        targetGroups,
        pickedTargets: selection.pickedTargets,
        completeTargets: selection.targetsConfirmed,
        finalization: selection.finalization,
        costs: selection.costs,
        destinations: selection.destinations,
        pickedCost: selection.pickedCost,
      })
    : sourceRoutes;
  const targetsComplete =
    groupRoutes.actions.length > 0 &&
    groupRoutes.actions.every(
      (action) => "targets" in action && (action.targets?.length ?? 0) === targetStep,
    );
  // Abilities and permanents can offer movement or other unrelated actions
  // alongside their targets. Keep those actions, but pick the target on its card.
  const hasTargetStep = (action: Action) =>
    "targets" in action && action.targets?.[targetStep] !== undefined;
  const targetRoutes = groupRoutes.actions.filter(hasTargetStep);
  const sourceTargeting =
    !!source &&
    !targetsComplete &&
    !hiddenChoice &&
    (isPreparingSpell(source) ||
      targetRoutes.some((action) => "targets" in action && !!action.targets?.[targetStep]?.length));
  const orderedTargets =
    targetRoutes.length > 0 &&
    targetRoutes.every(
      (action) => "targets" in action && action.targets?.[targetStep]?.length === 1,
    );
  const multipleTargetSteps =
    sourceTargeting &&
    choices.actions.some((action) => "targets" in action && (action.targets?.length ?? 0) > 1);
  const targetSet = !targetsComplete && !orderedTargets;
  const destinationStep = selection.destinations?.length ?? 0;
  const choosingDestination =
    !!source &&
    (isPreparingSpell(source) || targetGroups.length > 0) &&
    (!state.prompt || !!managedSpell) &&
    !choosingFinalization &&
    targetsComplete &&
    choices.actions.some(
      (action) => "destinations" in action && (action.destinations?.length ?? 0) > destinationStep,
    );
  const costStep = selection.costs?.length ?? 0;
  const choosingCost =
    !!source &&
    (isPreparingSpell(source) || targetGroups.length > 0) &&
    (!state.prompt || !!managedSpell) &&
    !choosingFinalization &&
    !choosingDestination &&
    targetsComplete &&
    choices.actions.some((action) => "costs" in action && (action.costs?.length ?? 0) > costStep);
  const costSpec = playSourceAbility?.cardCosts?.[costStep];
  const costVerb =
    costSpec?.type === "discard"
      ? m.discard()
      : costSpec?.type === "exhaust"
        ? m.exhaust()
        : costSpec?.type === "kill"
          ? m.kill()
          : costSpec?.type === "recycle"
            ? m.recycle()
            : m.select();
  const costReady = (ids: readonly string[]) =>
    choices.actions.some((action) => {
      if (!("costs" in action)) return false;
      const group = action.costs?.[costStep];
      return group && group.length === ids.length && ids.every((id) => group.includes(id));
    });
  // Guard the gesture itself, including the interval before React paints or payment replies.
  const pendingIntent = useRef<GameState | undefined>(undefined);
  const isLocked = () => disabled || !!selection.returning || pendingIntent.current === state;
  const locked = disabled || !!selection.returning || pendingIntent.current === state;
  const submit = (draft: Action, context: Partial<Selection> = {}) => {
    if (disabled || pendingIntent.current === state) return;
    if (
      !automaticPayment &&
      (draft.type === "play" || draft.type === "activate" || draft.type === "hide")
    ) {
      setStored({ ...selection, ...context, draft, customPayment: true, automatic: false });
      return;
    }
    pendingIntent.current = state;
    setStored({ ...selection, ...context, draft, automatic: true });
  };
  const setDraft = (draft: Action, context: Partial<Selection> = {}) => {
    const promptContext = state.prompt
      ? { source: undefined, target: undefined, moving: undefined, ...context }
      : context;
    if (immediatePromptChoice(state, draft)) submit(draft, promptContext);
    else setStored({ ...selection, ...promptContext, draft, automatic: false });
  };
  const clearSelection = () => {
    setPlayAndHold(false);
    pendingIntent.current = undefined;
    setStored({ state, draft: promptDraft, limit: 40 });
  };
  const close = () => {
    if (pendingSpell || selection.returning) return;
    const origin = stagedDraft && source ? stageOrigin(source, true) : undefined;
    if (origin && !reduced) {
      pendingIntent.current = undefined;
      setStored({ ...selection, origin, returning: true, automatic: false });
    } else clearSelection();
  };
  useEffect(() => {
    if (!source) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [source, state, selection, reduced, pendingSpell]);
  useEffect(() => {
    if (!hiddenChoice || selection.gesture || selection.automatic) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest(".riftbound-choice-dismiss"))
        return;
      if (surface && event.target instanceof Node && !surface.contains(event.target)) close();
    };
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [hiddenChoice, selection, surface]);
  const cancelMove = () => {
    if (isLocked()) return;
    setStoredMove(undefined);
    clearSelection();
  };
  useEffect(() => {
    if (!movePlan || selection.gesture) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancelMove();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [movePlan, selection.gesture, locked]);
  const confirmMove = () => {
    if (!movePlan || isLocked()) return;
    if (!applyAction(state, viewerId, movePlan.action).ok) return;
    pendingIntent.current = state;
    if (onAction(movePlan.action)) {
      setStoredMove({ ...movePlan, confirmed: true });
      setStored(undefined);
    } else {
      pendingIntent.current = undefined;
      setDropIssue({ state, message: m.the_move_could_not_be_confirmed_try_again_or_cancel() });
    }
  };
  const plannedDrop = (id: string, target: string) => {
    const card = state.cards[id];
    const destination = automatedBoardLocation(state, target);
    if (
      !card ||
      card.zone !== "board" ||
      card.controller !== viewerId ||
      getGameplayCard(card.cardId).kind !== "unit" ||
      !destination
    )
      return;
    if (movePlan?.action.cards.includes(id) && destination === card.location)
      return {
        ...movePlan,
        action: { ...movePlan.action, cards: movePlan.action.cards.filter((c) => c !== id) },
      };
    const index = state.battlefields.findIndex((field) => field.id === destination);
    const zone = (["play", "battlefieldTwo", "battlefieldThree"] as const)[index];
    if (!zone || (movePlan && destination !== movePlan.action.destination)) return;
    const moving = selection.moving?.includes(id) ? selection.moving : [id];
    const action: Extract<Action, { type: "move" }> = {
      type: "move",
      cards: [...new Set([...(movePlan?.action.cards ?? []), ...moving])],
      destination,
    };
    return applyAction(state, viewerId, action).ok ? { state, action, zone } : undefined;
  };
  const paymentDraft =
    selection.draft ??
    (selection.gesture === "drag" && !sourceRoutes.more && sourceRoutes.actions.length === 1
      ? sourceRoutes.actions[0]!
      : null);
  // Prepare a unique play during the drag; releasing the pointer reuses the same request.
  const payment = usePaymentPreview(
    state,
    paymentDraft,
    (!!selection.automatic || selection.gesture === "drag") && !disabled,
    viewerId,
  );
  const submitted = useRef<Selection | undefined>(undefined);
  useEffect(() => {
    if (!selection.automatic || disabled || submitted.current === selection || !selection.draft)
      return;
    if (payment && payment.result?.status !== "ready") {
      if (selection.gesture === "drop" && (payment.error || payment.result)) {
        pendingIntent.current = undefined;
        setDropIssue({
          state,
          message: payment.error ?? payment.result?.reason ?? m.payment_is_unavailable(),
        });
        setStored({ state, draft: null, limit: 40 });
      }
      return;
    }
    submitted.current = selection;
    const ok =
      payment?.result?.status === "ready"
        ? onPayment(payment.result.actions)
        : onAction(selection.draft);
    if (!ok) {
      pendingIntent.current = undefined;
      setStored(
        selection.gesture ? { state, draft: null, limit: 40 } : { ...selection, automatic: false },
      );
    }
  }, [selection, disabled, payment, onAction, onPayment]);

  const damageOrder = selection.draft?.type === "assignDamage" ? selection.draft.order : undefined;
  const priorityOrder =
    damagePriority && damageOrder?.filter((id) => damagePriority.unitIds.includes(id));
  const damageProgress =
    damagePriority?.kind === "order"
      ? (selection.damageProgress ?? { assigned: [], complete: false })
      : undefined;
  const damageFirstUnit = damageProgress?.assigned[0];
  const damagePicksComplete = !damageProgress || damageProgress.complete;
  const damagePreview = useMemo(
    () =>
      damageOrder && prompt?.type === "damage" && prompt.player === viewerId
        ? previewCombatDamage(state, viewerId, damageOrder)
        : undefined,
    [state, damageOrder, viewerId],
  );
  const survivalChoice =
    damagePreview?.status === "ready" &&
    damagePlans?.plans.some(
      (plan) =>
        plan.preview.status === "ready" &&
        plan.preview.entries.some(
          (entry) =>
            entry.defeat !== damagePreview.entries.find((before) => before.id === entry.id)?.defeat,
        ),
    );
  const { playCue } = useSimulatorAudio();
  const changedDamage =
    !!damageProgress?.assigned.length ||
    (damageOrder &&
      promptDraft?.type === "assignDamage" &&
      damageOrder.join("|") !== promptDraft.order.join("|"));
  const outcomeFor = (id: string) =>
    damagePreview && damageOrder && damagePlans
      ? changeDamageOutcome(damagePlans.plans, damagePreview, damageOrder, id)
      : undefined;
  const reorderDamage = (next: string[]) => {
    if (isLocked() || priorityDisabled || !damageOrder)
      return "This assignment is no longer available.";
    const order = priorityOrder ? reorderDamagePriority(damageOrder, priorityOrder, next) : next;
    if (!order) return "Reorder the highlighted units.";
    const preview = previewCombatDamage(state, viewerId, order);
    if (preview.status === "invalid") return preview.reason;
    setDraft(
      { type: "assignDamage", order },
      priorityOrder ? { damageProgress: { assigned: [...next], complete: true } } : undefined,
    );
    playCue("counter.move");
  };
  const moveDamageToPosition = (id: string, position: number) => {
    if (damagePriority?.kind !== "order" || !priorityOrder?.includes(id)) return;
    if (!Number.isInteger(position) || position < 1 || position > priorityOrder.length) return;
    const next = priorityOrder.filter((other) => other !== id);
    next.splice(position - 1, 0, id);
    reorderDamage(next);
  };
  const damageEditingDisabled =
    !damagePreview || locked || priorityDisabled || !!selection.automatic;
  const confirmation = damageConfirmation({
    local: prompt?.type === "damage" && prompt.player === viewerId,
    submitting: selection.automatic === true && selection.draft?.type === "assignDamage",
    editingDisabled: damageEditingDisabled,
    preview: damagePreview,
    progress: damageProgress,
  });
  const confirmDamage = () => {
    if (!confirmation.disabled && selection.draft?.type === "assignDamage" && !isLocked())
      submit(selection.draft);
  };
  const resetDamage = () => {
    if (!isLocked()) close();
  };
  const changeOutcome = (id: string) => {
    if (isLocked() || priorityDisabled || !damageOrder || !damagePreview) return;
    if (damagePriority && suggestedDamageOrder) {
      if (!damagePriority.unitIds.includes(id)) return;
      setStored((storedSelection) => {
        const current = storedSelection?.state === state ? storedSelection : selection;
        if (current.automatic) return current;
        const next = pickDamagePriority(damagePriority, current.damageProgress, id);
        if (!next) return current;
        const order = reorderDamagePriority(
          suggestedDamageOrder,
          damagePriority.unitIds,
          next.order,
        );
        if (!order) return current;
        return {
          ...current,
          target: id,
          draft: { type: "assignDamage", order },
          damageProgress: next.progress,
        };
      });
      if (damagePicksComplete || !damageProgress?.assigned.includes(id)) playCue("counter.move");
      return;
    }
    const order = outcomeFor(id)?.order;
    if (!order) return;
    setStored({ ...selection, target: id, draft: { type: "assignDamage", order } });
    playCue("counter.move");
  };
  useEffect(() => {
    if (
      !damagePlans?.automatic ||
      disabled ||
      preserveDamageChoice ||
      autoDamage.current === state ||
      failedAutoDamage.current === state
    )
      return;
    autoDamage.current = state;
    submit({ type: "assignDamage", order: damagePlans.plans[0]!.order });
  }, [state, damagePlans, disabled, preserveDamageChoice]);
  const forcedFreePlay = useMemo(() => {
    if (prompt?.type !== "finalizePlay" || !prompt.pending.ignoreCost || more || !automaticPayment)
      return;
    const remaining = actions.filter((action) => action.type !== "rune");
    const action = remaining.length === 1 ? remaining[0] : undefined;
    if (
      action?.type !== "play" ||
      action.costs?.some((group) => group.length) ||
      action.costOrder?.length
    )
      return;
    const result = applyAction(state, viewerId, action);
    if (!result.ok) return;
    const resources = (p: GameState["players"]["p1"]) => [
      p.energy,
      p.spellEnergy,
      p.showdownEnergy,
      p.unitEnergy,
      p.xp,
      p.power,
      p.spellPower,
      p.gearPower,
      p.permanentPlayPower,
    ];
    return JSON.stringify(resources(state.players[viewerId])) ===
      JSON.stringify(resources(result.state.players[viewerId]))
      ? action
      : undefined;
  }, [state, actions, more, automaticPayment, viewerId]);
  useEffect(() => {
    if (forcedFreePlay && !disabled && (!source || source === pendingSpell)) submit(forcedFreePlay);
  }, [forcedFreePlay, disabled, source, pendingSpell]);
  const formationRanks = useMemo(
    () =>
      new Map(
        Object.values(state.cards)
          .filter((card) => card.zone === "board" && getGameplayCard(card.cardId).kind === "unit")
          .map((card) => [
            card.id,
            damageRanks(state, card, card.controller === "p1" ? "p2" : "p1")[0]!,
          ]),
      ),
    [state],
  );
  const targetGroup = selection.targetGroup ?? 0;
  // A target can have left play before resolution. Only offer retained cards
  // from legal sets when the full inventory is available.
  const subsetChoices =
    prompt?.type === "targetSubset"
      ? prompt.targets.map((ids, group) =>
          ids.filter(
            (id) =>
              choices.more ||
              choices.actions.some(
                (action) =>
                  action.type === "chooseTargetSubset" && action.targets[group]?.includes(id),
              ),
          ),
        )
      : undefined;
  const candidateIds = new Set<string>(
    prompt?.type === "damage" && prompt.player === viewerId
      ? (damagePriority?.unitIds ?? (damageOrder ?? []).filter((id) => !!outcomeFor(id)))
      : subsetChoices
        ? subsetChoices[targetGroup]
        : prompt?.type === "targets"
          ? linkedTargetCandidates(
              state,
              prompt.trigger.ability,
              selection.targetGroup ?? 0,
              selection.draft?.type === "chooseTargets" ? selection.draft.targets : [],
              prompt.trigger.controller,
              prompt.trigger.source,
            )
          : prompt?.type === "triggerSubject"
            ? prompt.cards
            : prompt?.type === "cards" ||
                prompt?.type === "selectCards" ||
                prompt?.type === "inspectDeck"
              ? prompt.options
              : [],
  );
  const sacrificeTargets =
    prompt?.type === "deathReplacement" &&
    prompt.options.length > 0 &&
    prompt.options.every(
      (o) =>
        o.kind === "sacrificeSelf" &&
        o.unit === prompt.options[0]?.unit &&
        state.cards[o.sacrifice ?? o.source]?.zone === "board",
    ) &&
    new Set(prompt.options.map((o) => o.sacrifice ?? o.source)).size === prompt.options.length
      ? prompt.options
      : undefined;
  sacrificeTargets?.forEach((o) => candidateIds.add(o.sacrifice ?? o.source));
  // One legal action per visible card can be resolved on that card. Keep
  // explicit effect choices when two rules refer to the same physical copy.
  const directActions = new Map<string, Action>();
  if (
    !source &&
    !choices.more &&
    !sacrificeTargets &&
    prompt &&
    (prompt.type === "targets" ||
      prompt.type === "harmReplacement" ||
      prompt.type === "damageReplacement" ||
      prompt.type === "deathReplacement")
  ) {
    const byCard = new Map<string, Action[]>();
    for (const action of choices.actions) {
      let id: string | undefined;
      if (
        prompt.type === "targets" &&
        !prompt.candidates.length &&
        action.type === "chooseTargets" &&
        action.payCost !== false &&
        action.costs?.flat().length === 1
      )
        id = action.costs.flat()[0];
      if (prompt.type === "damageReplacement" && action.type === "chooseDamageReplacement") {
        const origin = prompt.options.find((option) => option.id === action.replacement)?.source;
        // A lingering effect can outlive the card that supplied it.
        if (origin && state.cards[origin.id]?.version === origin.version) id = origin.id;
      }
      if (prompt.type === "harmReplacement" && action.type === "chooseHarmReplacement")
        id = prompt.options.find((option) => option.id === action.replacement)?.source;
      if (prompt.type === "deathReplacement" && action.type === "chooseDeathReplacement") {
        const option = prompt.options.find((option) => option.id === action.replacement);
        // Banish acts on the dying unit. The spell that offered it can
        // already be in the trash and is not the card the player selects.
        id = option?.kind === "banish" ? option.unit : (option?.sacrifice ?? option?.source);
      }
      if (!id) continue;
      const card = state.cards[id];
      if (card?.zone === "board" || (card?.zone === "hand" && card.owner === viewerId))
        byCard.set(id, [...(byCard.get(id) ?? []), action]);
    }
    byCard.forEach((variants, id) => {
      if (variants.length === 1) {
        directActions.set(id, variants[0]!);
        candidateIds.add(id);
      }
    });
  }
  if (source)
    choices.actions.forEach((action) => {
      if ("targets" in action) {
        const ids = action.targets?.[targetStep];
        ids?.forEach((id) => candidateIds.add(id));
      }
    });
  if (targetSet) selection.pickedTargets?.forEach((id) => candidateIds.add(id));
  else if (!orderedTargets) selection.pickedTargets?.forEach((id) => candidateIds.delete(id));
  if (selection.targetsConfirmed || choosingFinalization || choosingCost) candidateIds.clear();
  if (choosingDestination) {
    candidateIds.clear();
    choices.actions.forEach((action) => {
      if ("destinations" in action) {
        const location = action.destinations?.[destinationStep];
        if (location) candidateIds.add(location);
      }
    });
  }
  if (choosingCost) {
    choices.actions.forEach((action) => {
      if ("costs" in action) action.costs?.[costStep]?.forEach((id) => candidateIds.add(id));
    });
    selection.pickedCost?.forEach((id) => candidateIds.add(id));
  }
  const movableDuringPlan = useMemo(
    () => movePlan && eligibleMovers(movePlan, viewerId),
    [movePlan, viewerId],
  );
  const actionState: RiftboundBoardInteraction["actionState"] = (id) =>
    movableDuringPlan
      ? movableDuringPlan.has(id)
        ? "available"
        : "unavailable"
      : candidateIds.has(id)
        ? undefined
        : sourceActionState(id);
  // A buried trash card still needs the picker. Only the exposed rail card is clickable.
  const exposedRecycle =
    prompt?.type === "cards" &&
    prompt.reason === "recycle" &&
    prompt.options.length === 1 &&
    state.players[viewerId].trash.length === 1 &&
    state.players[viewerId].trash[0] === prompt.options[0];
  // Funding abilities stay on their sources. They are alternatives, not
  // legal targets for the pending trigger or its drag gesture.
  const activations = new Map<string, Extract<Action, { type: "activate" }>>();
  if (!source && !choices.more && prompt?.type === "targets") {
    for (const action of choices.actions) {
      if (action.type !== "activate" || candidateIds.has(action.card) || action.targets?.length)
        continue;
      const card = state.cards[action.card];
      if (!card || !["board", "legend", "champion"].includes(card.zone)) continue;
      if (
        choices.actions.some(
          (other) => other !== action && other.type === "activate" && other.card === action.card,
        )
      )
        continue;
      activations.set(action.card, action);
    }
  }
  // Partition the active role only. Never duplicate a playable hand or board
  // card in the pile picker, including when a later role uses a different zone.
  const offboardIds = [...candidateIds].filter((id) => {
    if (
      exposedRecycle ||
      id === "p1:base" ||
      id === "p2:base" ||
      state.battlefields.some((field) => field.id === id)
    )
      return false;
    const card = state.cards[id];
    if (!card) return true;
    if (card.zone === "hand") return card.owner !== viewerId;
    // The resource rail combines identical runes.
    if (card.zone === "board") return getGameplayCard(card.cardId).kind === "rune";
    return !["legend", "champion", "hidden"].includes(card.zone);
  });
  const boardTargeting =
    !offboardIds.length &&
    (candidateIds.size > 0 ||
      (prompt?.type === "targets" && prompt.candidates.length > 0) ||
      !!subsetChoices);
  const cardOnBoard =
    boardTargeting &&
    prompt?.type === "cards" &&
    [
      "recycle",
      "attachmentCopy",
      "deathSacrifice",
      "discard",
      "hiddenOverflow",
      "readyBySpendingBuff",
      "tokenReplacement",
      "spendBuff",
    ].includes(prompt.reason);
  if (hiddenChoice) candidateIds.clear();
  if (selection.intent === "hide") {
    candidateIds.clear();
    hiddenOptions?.hides.forEach((a) => candidateIds.add(a.location));
  }
  if (disabled || selection.returning) candidateIds.clear();
  const aimingSelectors = useMemo(
    () =>
      stagedDraft ? [...candidateIds].map((id) => `[data-riftbound-card="${CSS.escape(id)}"]`) : [],
    [stagedDraft, source, state, selection],
  );
  const aimingPoint = useMemo(
    () =>
      selection.pointer ??
      (selection.origin
        ? {
            left: selection.origin.left + selection.origin.width / 2,
            top: selection.origin.top + selection.origin.height / 2,
          }
        : undefined),
    [selection.origin, selection.pointer],
  );
  const selectedIds = new Set<string>(source ? [source] : []);
  selection.moving?.forEach((id) => selectedIds.add(id));
  selection.pickedTargets?.forEach((id) => selectedIds.add(id));
  targetGroups.flat().forEach((id) => selectedIds.add(id));
  selection.pickedCost?.forEach((id) => selectedIds.add(id));
  if (selection.draft && "targets" in selection.draft)
    selection.draft.targets?.flat().forEach((id) => selectedIds.add(id));
  if (selection.draft?.type === "chooseCards")
    selection.draft.cards.forEach((id) => selectedIds.add(id));

  const groupMove = (target: string): Action | undefined => {
    const destination = automatedBoardLocation(state, target);
    if (!destination || !selection.moving || selection.moving.length < 2) return;
    const action: Action = { type: "move", cards: selection.moving, destination };
    return applyAction(state, viewerId, action).ok ? action : undefined;
  };
  const choosingCards =
    prompt?.type === "cards" ||
    prompt?.type === "selectCards" ||
    prompt?.type === "inspectDeck" ||
    prompt?.type === "triggerSubject";
  const beginSource = (id: string, hold = false) => {
    if (choosingCards || choosingCost) return false;
    const explicitPlay = hold && isHiddenSource(id);
    const next = explicitPlay
      ? automatedCardActions(state, id, { viewerId, intent: "play" })
      : query(id);
    if (!next.actions.length && !isHiddenSource(id)) return false;
    setPlayAndHold(hold);
    const card = state.cards[id];
    const origin = stageOrigin(id);
    const pointer = lastPointer.current;
    setStored({
      state,
      origin,
      pointer,
      source: id,
      intent: explicitPlay ? "play" : undefined,
      draft: null,
      limit: 40,
      moving:
        card?.zone === "board" && getGameplayCard(card.cardId).kind === "unit" ? [id] : undefined,
    });
    if (!hold && isHiddenSource(id)) return true;
    const only = next.actions[0];
    if (
      next.actions.length === 1 &&
      !next.more &&
      !(only && "costs" in only && only.costs?.length) &&
      !(only && "destinations" in only && only.destinations?.length) &&
      !(only && !isPreparingSpell(id) && "targets" in only && only.targets?.flat().length) &&
      !(
        isPreparingSpell(id) &&
        ((only && "targets" in only && (only.targets?.flat().length ?? 0) > 1) ||
          playAbility(state, state.cards[id]!)?.modes?.length ||
          playAbility(state, state.cards[id]!)?.repeat?.length)
      )
    )
      submit(next.actions[0]!, {
        source: id,
        intent: explicitPlay ? "play" : undefined,
        origin,
        pointer,
      });
    return true;
  };
  const chooseCard = (id: string, additive = false) => {
    if (movePlan) return false;
    if (prompt?.type === "damage") {
      if (damageOrder?.includes(id)) changeOutcome(id);
      return true;
    }
    if (isLocked()) return false;
    const sacrifice = sacrificeTargets?.find((o) => (o.sacrifice ?? o.source) === id);
    if (sacrifice) {
      submit({ type: "chooseDeathReplacement", unit: sacrifice.unit, replacement: sacrifice.id });
      return true;
    }
    if (!prompt && !source && state.cards[id]?.zone === "hidden") return false;
    if (selection.intent === "hide" && !prompt) {
      const field = state.cards[id]?.location ?? id;
      const index = state.battlefields.findIndex((f) => f.id === field);
      if (index >= 0)
        chooseZone("zone:shared:" + ["play", "battlefieldTwo", "battlefieldThree"][index]);
      return true;
    }
    if (!prompt && actionState(id) === "unavailable" && !isHiddenSource(id)) return false;
    const direct = directActions.get(id) ?? activations.get(id);
    if (direct) {
      submit(direct);
      return true;
    }
    if (
      prompt?.type === "splitDamage" &&
      prompt.targets.length === 2 &&
      selection.draft?.type === "assignSplitDamage" &&
      prompt.targets.includes(id)
    ) {
      const other = prompt.targets.find((target) => target !== id)!;
      const remaining = selection.draft.allocations[other] ?? 0;
      if (remaining > (prompt.amount >= 2 ? 1 : 0))
        setDraft({
          ...selection.draft,
          allocations: { [id]: (selection.draft.allocations[id] ?? 0) + 1, [other]: remaining - 1 },
        });
      return true;
    }
    if (choosingDestination) return chooseDestination(id);
    if (choosingCost) {
      if (!candidateIds.has(id)) return false;
      const pickedCost = selection.pickedCost?.includes(id)
        ? selection.pickedCost.filter((card) => card !== id)
        : [...(selection.pickedCost ?? []), id];
      setStored({ ...selection, pickedCost, draft: null });
      return true;
    }
    const card = state.cards[id];
    const draft = selection.draft ?? promptDraft;
    if (prompt && !candidateIds.has(id)) return managedSpell ? false : beginSource(id);
    if (
      !prompt &&
      additive &&
      card?.controller === viewerId &&
      card.zone === "board" &&
      getGameplayCard(card.cardId).kind === "unit"
    ) {
      const moving = selection.moving?.includes(id)
        ? selection.moving.filter((card) => card !== id)
        : [...(selection.moving ?? []), id];
      setStored({ state, source: moving[0], moving, selectingGroup: true, draft: null, limit: 40 });
      return true;
    }
    if (subsetChoices && draft?.type === "chooseTargetSubset") {
      const targets = subsetChoices.map((ids, group) => {
        const picked = draft.targets[group] ?? [];
        return group === targetGroup
          ? ids.filter((card) => (card === id ? !picked.includes(card) : picked.includes(card)))
          : picked;
      });
      const next = { ...draft, targets };
      if (targets.flat().length === 1 && applyAction(state, viewerId, next).ok) submit(next);
      else setDraft(next);
      return true;
    }
    if (prompt?.type === "targets" && draft?.type === "chooseTargets") {
      const activeGroup = selection.targetGroup ?? 0;
      const index = prompt.candidates[activeGroup]?.includes(id) ? activeGroup : -1;
      if (index < 0) return false;
      const current = draft.targets[index] ?? [];
      const spec = prompt.trigger.ability.targets?.[index];
      if (!spec) return false;
      const maximum = targetMaximum(
        state,
        spec,
        prompt.trigger.controller,
        prompt.trigger.source,
        undefined,
        draft.targets,
      );
      const chosen = current.includes(id)
        ? current.filter((card) => card !== id)
        : maximum === 1
          ? [id]
          : current.length < maximum
            ? [...current, id]
            : current;
      const targets = prompt.candidates.map((_, group) =>
        group === index
          ? chosen
          : group < index && draft?.type === "chooseTargets"
            ? (draft.targets[group] ?? [])
            : [],
      );
      const nextGroup = prompt.candidates.findIndex((_, i) => i > index && !targets[i]?.length);
      const nextDraft = { ...draft, targets };
      // A completed fixed pick can leave an optional final slot with no
      // candidates (e.g. Bedeviling Stranger at an empty battlefield).
      if (
        nextGroup > 0 &&
        nextGroup === prompt.candidates.length - 1 &&
        chosen.length === maximum &&
        promptUsesDirectSelection(state) &&
        !linkedTargetCandidates(
          state,
          prompt.trigger.ability,
          nextGroup,
          targets,
          prompt.trigger.controller,
          prompt.trigger.source,
        ).length &&
        applyAction(state, viewerId, nextDraft).ok
      ) {
        submit(nextDraft);
        return true;
      }
      setDraft(
        nextDraft,
        nextGroup >= 0 && chosen.length >= maximum ? { targetGroup: nextGroup } : {},
      );
      return true;
    }
    if (
      draft?.type === "chooseCards" &&
      (prompt?.type === "cards" ||
        prompt?.type === "selectCards" ||
        prompt?.type === "inspectDeck" ||
        prompt?.type === "triggerSubject") &&
      (prompt.type === "triggerSubject" ? prompt.cards : prompt.options).includes(id)
    ) {
      const max = prompt.type === "triggerSubject" ? 1 : prompt.max;
      if (prompt.type === "cards" && prompt.reason === "spendBuff") {
        const picked = draft.cards.filter((card) => card === id).length;
        const available = prompt.options.filter((card) => card === id).length;
        const cards =
          picked < available && draft.cards.length < max
            ? [...draft.cards, id]
            : draft.cards.filter((card) => card !== id);
        setDraft({ ...draft, cards });
        return true;
      }
      const cards = draft.cards.includes(id)
        ? draft.cards.filter((card) => card !== id)
        : max === 1
          ? [id]
          : draft.cards.length < max
            ? [...draft.cards, id]
            : draft.cards;
      const remainder =
        prompt.type === "inspectDeck" && prompt.orderRemainder
          ? prompt.cards.filter((card) => !cards.includes(card))
          : undefined;
      const previousOrder = draft.order ?? [];
      const order = remainder
        ? [
            ...previousOrder.filter((card) => remainder.includes(card)),
            ...remainder.filter((card) => !previousOrder.includes(card)),
          ]
        : undefined;
      if (exposedRecycle && cards.length && applyAction(state, viewerId, { ...draft, cards }).ok) {
        submit({ ...draft, cards });
      } else setDraft({ ...draft, cards, ...(order ? { order } : {}) });
      return true;
    }
    if (sourceTargeting && candidateIds.has(id)) {
      const pickedTargets =
        targetSet && selection.pickedTargets?.includes(id)
          ? selection.pickedTargets.filter((target) => target !== id)
          : [...(selection.pickedTargets ?? []), id];
      if (orderedTargets) finishTargetGroup(pickedTargets);
      else
        setStored({
          ...selection,
          pickedTargets,
          gesture: undefined,
          target: undefined,
          draft: null,
        });
      return true;
    }
    if (source && isPreparingSpell(source) && id !== source) return false;
    if (source && id !== source) {
      const targetActions = query(source, selection.limit, `attach:${id}`);
      if (targetActions.actions.length) {
        setStored({
          ...selection,
          target: `attach:${id}`,
          draft: null,
        });
        if (targetActions.actions.length === 1 && !targetActions.more)
          submit(targetActions.actions[0]!);
        return true;
      }
    }
    return beginSource(id);
  };
  const chooseZone = (target: string): boolean => {
    if (isLocked() || choosingCost || movePlan) return false;
    const location = automatedBoardLocation(state, target);
    if (selection.intent === "hide") {
      const matches = hiddenOptions?.hides.filter((a) => a.location === location) ?? [];
      if (matches.length === 1) submit(matches[0]!);
      else if (matches.length) setStored({ ...selection, target });
      return true;
    }
    if (hiddenChoice) return true;
    if (choosingDestination) return !!location && chooseDestination(location);
    if (location && candidateIds.has(location)) return chooseCard(location);
    if (location && (prompt?.type === "token" || prompt?.type === "showdown")) {
      const action = actions.find(
        (action) => action.type === "chooseLocation" && action.location === location,
      );
      if (action) {
        submit(action);
        return true;
      }
    }
    if (!source) return false;
    if (isPreparingSpell(source) && stagingZone(target)) {
      setStored({ ...selection, gesture: undefined, target: undefined });
      return true;
    }
    const group = groupMove(target);
    if (group) {
      submit(group);
      return true;
    }
    if (selection.moving && selection.moving.length > 1) return false;
    const next = query(source, selection.limit, target);
    if (!next.actions.length) return false;
    const move = !next.more ? resolveMoveDrop(state, next.actions, target, source) : undefined;
    if (move) submit(move);
    else if (next.actions.length === 1 && !next.more) submit(next.actions[0]!);
    else setStored({ ...selection, target, draft: null });
    return true;
  };
  const hiddenDropCache = useMemo(
    () => new Map<string, ReturnType<typeof resolveHiddenDrop>>(),
    [state, source, hiddenOptions, hiddenChoice, viewerId],
  );
  function hiddenDrop(target: string) {
    if (!hiddenChoice) return;
    if (!hiddenDropCache.has(target)) hiddenDropCache.set(target, resolveHiddenDrop(target));
    return hiddenDropCache.get(target);
  }
  function resolveHiddenDrop(target: string) {
    if (!hiddenChoice || !source || !hiddenOptions) return;
    const location = automatedBoardLocation(state, target);
    const hides = hiddenOptions.hides.filter((a) => a.location === location);
    const spell =
      getGameplayCard(state.cards[source]!.cardId).kind === "spell" && stagingZone(target);
    const plays = spell
      ? hiddenOptions.plays
      : automatedCardActions(state, source, {
          viewerId,
          intent: "play",
          target,
          affordableOnly: true,
          limit: 1,
        });
    return { hides, plays, spell };
  }
  function chooseHiddenIntent(intent: "play" | "hide", target = selection.droppedAt) {
    if (!source || isLocked()) return;
    const drop = target ? hiddenDrop(target) : undefined;
    const context = {
      source,
      intent,
      gesture: undefined,
      droppedAt: undefined,
      target: intent === "play" && drop?.spell ? undefined : target,
    };
    const options =
      intent === "hide"
        ? drop?.hides
        : automatedCardActions(state, source, {
            viewerId,
            intent,
            affordableOnly: true,
            target: context.target,
            limit: 2,
          }).actions;
    if (options?.length === 1) {
      const action = options[0]!;
      if (
        action.type === "hide" ||
        (action.type === "play" &&
          !action.targets?.flat().length &&
          !action.costs?.length &&
          !action.modes?.length &&
          !action.destinations?.length &&
          !action.repeat?.length)
      ) {
        submit(action, context);
        return;
      }
    }
    setStored({ ...selection, ...context, draft: null });
  }
  const advance = automatedAdvanceAction(state, viewerId);
  const advanceTurn = () => {
    if (!advance || isLocked() || movePlan) return;
    pendingIntent.current = state;
    if (!onAction(advance)) pendingIntent.current = undefined;
  };
  // Idle windows stall a bot game: time the pass/focus windows that wait on the
  // local player (opponent's turn, chain responses, showdown focus). The main
  // phase of the player's own turn stays untimed so thinking is never punished.
  const passTimer = usePassTimer(
    !!autoPassTimer &&
      !!advance &&
      !locked &&
      (state.turnPlayer !== viewerId || !!state.chain.length || !!state.showdown) &&
      !movePlan &&
      !selection.source &&
      !selection.gesture,
    state,
    advanceTurn,
  );
  const passTimerControl: RiftboundPassTimerControl | undefined = passTimer.active
    ? {
        seconds: passTimer.seconds,
        progress: passTimer.progress,
        extended: passTimer.extended,
        extend: passTimer.extend,
      }
    : undefined;
  const showdownIndex = state.showdown
    ? state.battlefields.findIndex((field) => field.id === state.showdown?.location)
    : -1;
  const combatView = showdownView(state, viewerId);
  const timing = moveShowdownTiming(
    state,
    movePlan
      ? { count: movePlan.action.cards.length }
      : storedMove?.confirmed && storedMove.state === state
        ? { count: storedMove.action.cards.length, submitted: true }
        : undefined,
    viewerId,
  );
  const reactionWindow = timing?.window === "reaction";
  const opponentDeciding = timing?.actor && timing.actor !== viewerId;
  const priorityWait =
    opponentDeciding && reactionWindow
      ? m.opponent_has_priority()
      : opponentDeciding && timing.window === "focus"
        ? m.opponent_has_focus()
        : undefined;
  const waitingReason =
    priorityWait ??
    (!advance
      ? state.winner
        ? m.game_finished_label()
        : riftboundDecider(state) !== viewerId
          ? m.waiting_for_the_opponent_s_decision()
          : prompt
            ? m.complete_your_choice_before_passing()
            : m.waiting_for_the_game_to_advance()
      : undefined);
  const passAdvance = advance ? { disabled: locked || !!movePlan, run: advanceTurn } : undefined;
  const showCombatControls =
    !state.winner &&
    (!!state.showdown ||
      prompt?.type === "damageReplacement" ||
      (combatView.stage === "result" && !movePlan));
  const chosenDrop =
    hiddenChoice && selection.droppedAt ? hiddenDrop(selection.droppedAt) : undefined;
  const previewDraft = chosenDrop?.plays.actions[0];
  const hiddenPreview = useMemo<RiftboundBoardInteraction["hiddenPreview"]>(() => {
    if (!source || !chosenDrop || !selection.previewIntent) return;
    if (selection.previewIntent === "hide") return { card: source, intent: "hide", rotation: 0 };
    if (chosenDrop.spell || previewDraft?.type !== "play") return;
    const plan = planRunePayment(state, viewerId, previewDraft);
    const placed = plan.status === "ready" && plan.state.cards[source];
    if (placed && placed.zone === "board")
      return { card: source, intent: "play", rotation: placed.ready ? 0 : 90 };
  }, [chosenDrop, source, state, selection.previewIntent, previewDraft, viewerId]);
  const decisionEntities = useMemo(
    () => (prompt || source ? riftboundDecisionEntities(state, viewerId) : undefined),
    [state, prompt, source, viewerId],
  );
  const publicName = (id: string) => {
    const field = state.battlefields.find((f) => f.id === id);
    const chain = state.chain.find((item) => item.id === id);
    return field
      ? matchCardName(field.cardId)
      : (decisionEntities?.get(chain?.source.id ?? id)?.title ?? m.hidden_card());
  };
  const undoTarget = () =>
    setStored({
      ...selection,
      targetGroups: targetGroups.slice(0, -1),
      target: undefined,
      pickedTargets: [],
      targetsConfirmed: false,
      destinations: undefined,
      costs: undefined,
      pickedCost: undefined,
      draft: null,
    });
  const editPreviousTarget = targetStep > 0 && (
    <Button variant="subtle" disabled={locked} onClick={undoTarget}>
      <IconArrowBackUp size={17} aria-hidden="true" />
      {m.edit()}{" "}
      <span className="riftbound-edit-subject">
        {targetGroups.at(-1)?.map(publicName).join(", ") || "previous target"}
      </span>
    </Button>
  );
  const targetPortrait = (id: string) => {
    const chain = state.chain.find((item) => item.id === id);
    const picture = decisionEntities?.get(chain?.source.id ?? id)?.imageUrl;
    return (
      <span className="riftbound-chain-subject">
        {picture && (
          <span className="riftbound-roster-portrait" aria-hidden="true">
            <img src={picture} alt="" />
          </span>
        )}
        {publicName(id)}
      </span>
    );
  };
  const nextEffect = state.resolution?.remaining[0];
  const targetSpec =
    prompt?.type === "targets"
      ? prompt.trigger.ability.targets?.[selection.targetGroup ?? 0]
      : undefined;
  const choiceVerb =
    prompt?.type === "cards"
      ? (
          {
            deathSacrifice: m.sacrifice(),
            attachmentCopy: m.copy(),
            discard: m.discard(),
            hiddenOverflow: m.trash(),
            readyBySpendingBuff: m.spend_buff_to_ready(),
            spendBuff: m.spend_buff(),
            tokenReplacement: m.use_replacement(),
            predict: m.recycle(),
            recycle: m.recycle(),
            readyEntry: m.play_ready(),
          } as const
        )[prompt.reason]
      : prompt?.type === "selectCards" &&
          nextEffect?.type === "playCard" &&
          nextEffect.ignoreCost === "base"
        ? m.play_without_base_cost()
        : prompt?.type === "triggerSubject"
          ? m.choose_for_trigger()
          : targetSpec?.kind === "battlefield"
            ? m.choose_battlefield()
            : prompt?.type === "targets" &&
                prompt.trigger.ability.effects.length === 1 &&
                prompt.trigger.ability.effects[0]?.type === "buff"
              ? m.buff()
              : m.choose();
  const locationVerb =
    prompt?.type === "showdown"
      ? m.start_showdown_here()
      : prompt?.type === "token"
        ? m.create_value1_here({ value1: matchCardName(prompt.cardId) })
        : targetSpec?.kind === "battlefield"
          ? m.choose_battlefield()
          : undefined;
  const marks = new Map<string, string>();
  if (prompt?.type === "triggerSubject" && boardTargeting)
    prompt.cards.forEach((id, index) => marks.set(id, String(index + 1)));
  sacrificeTargets?.forEach((o, index) => marks.set(o.sacrifice ?? o.source, String(index + 1)));
  if (prompt?.type === "cards" && prompt.reason === "tokenReplacement")
    for (const id of prompt.options) {
      const card = state.cards[id];
      if (!card) continue;
      const behavior = getGameplayCard(card.cardId).behavior;
      if (behavior?.unitTokenCopy) marks.set(id, m.one_extra_token());
      else if (behavior?.unitTokenReplacement)
        marks.set(id, matchCardName(behavior.unitTokenReplacement.cardId));
    }
  let splitDamage: ReadonlyMap<string, SplitAllocation> | undefined;
  const splitDraft = selection.draft;
  if (
    prompt?.type === "splitDamage" &&
    prompt.targets.length === 2 &&
    splitDraft?.type === "assignSplitDamage"
  ) {
    splitDamage = new Map(
      prompt.targets.map((id, index) => {
        const position = index + 1;
        const amount = splitDraft.allocations[id] ?? 0;
        marks.set(id, m.value1_damage_value2({ value1: amount, value2: position }));
        return [id, { position, amount }];
      }),
    );
  }
  if (cardOnBoard && (prompt.reason === "hiddenOverflow" || prompt.reason === "deathSacrifice")) {
    prompt.options.forEach((id, index) => marks.set(id, String(index + 1)));
  }
  const groups = selection.draft?.type === "chooseTargets" ? selection.draft.targets : targetGroups;
  if (selection.draft?.type === "chooseTargetSubset")
    selection.draft.targets.flat().forEach((id) => marks.set(id, "✓"));
  groups.forEach((ids, i) =>
    ids.forEach((id) => marks.set(id, m.target_value1({ value1: i + 1 }))),
  );
  if (
    prompt?.type === "cards" &&
    selection.draft?.type === "chooseCards" &&
    ["spendBuff", "readyBySpendingBuff"].includes(prompt.reason)
  ) {
    const picked = selection.draft.cards;
    for (const id of new Set(prompt.options)) {
      const buff = state.cards[id]?.buff ?? 0;
      const spent = picked.filter((card) => card === id).length;
      marks.set(
        id,
        spent
          ? m.buff_value2_buffs({ buff, value2: buff - spent })
          : `${buff} ${buff === 1 ? m.buff() : m.buffs()}`,
      );
    }
  }
  if (
    prompt?.type === "targets" &&
    !directActions.size &&
    prompt.trigger.ability.cardCosts?.some((c) => c.type === "spendBuff") &&
    prompt.trigger.ability.effects.some((e) => e.type === "ready" && e.to === "self")
  )
    marks.set(prompt.trigger.source.id, m.will_ready());
  if (
    prompt?.type === "harmReplacement" ||
    prompt?.type === "replacementPayment" ||
    prompt?.type === "equipPayment"
  )
    marks.set(
      prompt.type === "equipPayment" ? prompt.unit.id : prompt.unit,
      prompt.type === "equipPayment" ? m.equip_here() : m.affected_unit(),
    );
  if (prompt?.type === "deathReplacement") {
    prompt.options.forEach((o) => marks.set(o.unit, m.recall_target()));
    for (const [id, action] of directActions) {
      if (action.type !== "chooseDeathReplacement") continue;
      const option = prompt.options.find((o) => o.id === action.replacement);
      if (option?.kind === "banish") marks.set(id, m.banish());
      else if (option?.sacrifice || option?.kind === "sacrificeSelf") marks.set(id, m.sacrifice());
      else if (option?.kind === "buffRecall") marks.set(id, m.spend_buff());
    }
  }
  const returnTarget =
    prompt?.type === "targets" &&
    targetSpec?.kind === "unit" &&
    prompt.trigger.ability.effects.some(
      (e) =>
        e.type === "ifCount" &&
        e.effects.some(
          (inner) =>
            inner.type === "return" &&
            typeof inner.to === "object" &&
            "target" in inner.to &&
            inner.to.target === (selection.targetGroup ?? 0),
        ),
    );
  if (prompt?.type === "harmReplacement") {
    for (const option of prompt.options) {
      if (directActions.has(option.source))
        marks.set(
          option.source,
          option.kind === "replaceWithMight"
            ? `${option.amount > 0 ? "+" : ""}${option.amount}`
            : `−${Math.abs(option.amount)}`,
        );
    }
  }
  const baseCostPrompt =
    prompt?.type === "targets" &&
    !prompt.candidates.length &&
    actions.some(
      (a) =>
        a.type === "chooseTargets" &&
        a.costs?.flat().some((id) => state.cards[id]?.location === `${viewerId}:base`),
    );
  const inspectBase =
    baseCostPrompt ||
    (prompt?.type === "equipPayment" &&
      state.cards[prompt.gear.id]?.location === `${viewerId}:base`) ||
    (prompt?.type === "finalizePlay" &&
      choices.actions.some((a) => a.type === "play" && a.location === `${viewerId}:base`) &&
      !boardTargeting);
  const combatZone = state.showdown
    ? ["shared:play", "shared:battlefieldTwo", "shared:battlefieldThree"][
        state.battlefields.findIndex((field) => field.id === state.showdown?.location)
      ]
    : undefined;
  const automaticDamage =
    damagePlans?.automatic && !preserveDamageChoice && failedAutoDamage.current !== state;
  const damageBoardControls: RiftboundBoardInteraction["damageBoardControls"] =
    combatZone && state.prompt?.type === "damage"
      ? {
          zone: combatZone,
          group: damagePriority?.group,
          ordered: damagePriority?.kind === "order",
          damage: damagePriority?.damage ?? state.prompt.amount,
          changed: !!changedDamage,
          progress: damageProgress,
          editingDisabled: damageEditingDisabled,
          ...confirmation,
          disabled: confirmation.disabled || !!automaticDamage,
          detailsOpen: !!damageDetailsKey && damageDetailsFor === damageDetailsKey,
          detailsButtonRef: damageDetailsButton,
          toggleDetails: () => {
            if (damageDetailsFor === damageDetailsKey) damageDetailsButton.current?.focus();
            setDamageDetailsFor((open) =>
              open === damageDetailsKey ? undefined : damageDetailsKey,
            );
          },
          confirm: confirmDamage,
          reset: resetDamage,
          moveToPosition: moveDamageToPosition,
        }
      : undefined;
  const chainDrops: { id: string; card: string; controller: string; target?: string }[] = [];
  const dropChoices: { target: string; label: string }[] = [];
  if (selection.gesture === "drag" && source && !locked) {
    for (const action of sourceRoutes.actions) {
      if (action.type === "rune")
        dropChoices.push({
          target: `rune:${action.mode}`,
          label: action.mode === "power" ? m.recycle_for_power() : m.exhaust_for_energy(),
        });
    }
  }
  const tapChain =
    sourceTargeting &&
    orderedTargets &&
    !locked &&
    !selection.gesture &&
    !choosingFinalization &&
    !choosingCost &&
    !choosingDestination &&
    offboardIds.length > 0 &&
    offboardIds.every((id) => state.chain.some((item) => item.spell === id || item.id === id));
  if ((selection.gesture === "drag" && source && !locked) || tapChain) {
    // Number from the top of the chain. Retain ineligible entries in their
    // positions so identical spells never change places as the drag starts.
    for (const item of [...state.chain].reverse()) {
      const target = candidateIds.has(item.id) ? item.id : item.spell;
      chainDrops.push({
        id: item.id,
        card: item.spell ?? item.source.id,
        controller: item.controller,
        target: target && candidateIds.has(target) ? `attach:${target}` : undefined,
      });
    }
  }
  const onCardActions = new Set([...directActions.values(), ...activations.values()]);
  const visibleActions = source
    ? choices.actions
    : choices.actions.filter((action) => action.type !== "rune" && !onCardActions.has(action));
  const plays = selection.target ? visibleActions.filter((action) => action.type === "play") : [];
  const costChoice =
    !!source &&
    !!selection.target &&
    !selection.draft &&
    !choices.more &&
    !prompt &&
    !choosingCost &&
    !choosingDestination &&
    visibleActions.length === 2 &&
    plays.length === 2 &&
    !!plays[0]!.payAdditional !== !!plays[1]!.payAdditional;
  const paying =
    costChoice ||
    choosingCost ||
    !!selection.customPayment ||
    prompt?.type === "payEnergy" ||
    prompt?.type === "payPower" ||
    prompt?.type === "equipPayment" ||
    prompt?.type === "effectPayment" ||
    prompt?.type === "replacementPayment";
  const interaction: RiftboundBoardInteraction = {
    paying,
    dropChoices,
    chainDrops: chainDrops.some((entry) => entry.target) ? chainDrops : undefined,
    hiddenDestination: hiddenChoice ? selection.droppedAt : undefined,
    hiddenPreview,
    activationLabel: (id) => {
      const action = activations.get(id);
      return action && actionChoiceLabel(state, action);
    },
    markFor: (id) => marks.get(id),
    targetNumber: (id) => {
      const index = groups.findIndex((ids) => ids.includes(id));
      return index < 0 ? undefined : index + 1;
    },
    splitDamage,
    activeBattlefield:
      (["play", "battlefieldTwo", "battlefieldThree"] as const)[showdownIndex] ??
      movePlan?.zone ??
      (storedMove?.confirmed && storedMove.state === state ? storedMove.zone : undefined),
    movePreview: movePreview
      ? { cards: movePreview.action.cards, zone: movePreview.zone }
      : undefined,
    movePlan: movePlan
      ? {
          count: movePlan.action.cards.length,
          disabled: locked,
          confirm: confirmMove,
          cancel: cancelMove,
        }
      : undefined,
    targetingStep: sourceTargeting && candidateIds.size ? targetStep + 1 : undefined,
    candidateLabel: sacrificeTargets
      ? m.sacrifice()
      : prompt?.type === "splitDamage"
        ? m.transfer_here()
        : returnTarget
          ? m.return_to_hand()
          : sourceTargeting && candidateIds.size
            ? m.target_value1({ value1: targetStep + 1 })
            : prompt
              ? choiceVerb
              : undefined,
    locationLabel: locationVerb,
    handChoiceLabel: choosingCost
      ? costVerb
      : choosingCards || prompt?.type === "targets" || prompt?.type === "targetSubset"
        ? prompt?.type === "cards" &&
          prompt.reason === "discard" &&
          state.resolution &&
          nextEffect?.type === "draw"
          ? m.discard_draw_value1({
              value1: typeof nextEffect.amount === "number" ? nextEffect.amount : m.card_plural(),
            })
          : choiceVerb
        : undefined,
    decisionOwner: state.winner ? undefined : riftboundDecider(state),
    focusOwner: state.winner || state.showdown?.closed ? undefined : state.showdown?.focus,
    showdownUi: true,
    combat: combatZone
      ? { zone: combatZone, yours: combatView.yours, theirs: combatView.theirs }
      : undefined,
    damageBadges:
      damageOrder && damagePreview
        ? damageBadges(damageOrder, damagePreview, unitLabels)
        : undefined,
    damagePreview: !!damagePreview,
    damageFirstUnit,
    damageBoardControls,
    damageOrderPositions:
      damagePriority?.kind === "order"
        ? new Map(priorityOrder?.map((id, index) => [id, index + 1]))
        : undefined,
    formationRanks,
    advance: advance
      ? { label: combatView.passLabel, disabled: locked || !!movePlan, run: advanceTurn }
      : undefined,
    handSource: source && state.cards[source]?.zone === "hand" ? source : undefined,
    dragSource: selection.gesture ? source : undefined,
    stagedSource: stagedDraft?.id,
    paymentPreference: { automatic: automaticPayment, onChange: setAutomaticPayment },
    selectedIds,
    candidateIds:
      prompt?.type === "splitDamage" && prompt.targets.length === 2 && !locked
        ? new Set(prompt.targets)
        : candidateIds,
    actionState,
    canDrag: (id) =>
      !locked &&
      !prompt &&
      !choosingCost &&
      !!state.cards[id] &&
      (!movePlan ||
        (state.cards[id]!.zone === "board" &&
          getGameplayCard(state.cards[id]!.cardId).kind === "unit")) &&
      state.cards[id]!.controller === viewerId &&
      actionState(id) !== "unavailable" &&
      !["deck", "runeDeck", "trash", "banished"].includes(state.cards[id]!.zone),
    hiddenInspection: (id) => {
      const card = state.cards[id];
      if (card?.zone !== "hidden" || card.controller !== viewerId) return;
      if (card.hiddenTurn === state.turn) return { status: m.available_next_turn() };
      if (
        locked ||
        prompt ||
        !automatedCardActions(state, id, { viewerId, intent: "play", limit: 1 }).actions.length
      )
        return { status: m.waiting_for_a_legal_reaction() };
      return { play: () => beginSource(id) };
    },
    splitHiddenDrop: (target) => {
      if (selection.gesture !== "drag") return false;
      const drop = hiddenDrop(target);
      return !!drop?.hides.length && !!drop.plays.actions.length;
    },
    dropLabel: (target) => {
      if (selection.gesture !== "drag") return;
      const drop = hiddenDrop(target);
      if (drop?.hides.length)
        return drop.plays.actions.length ? m.play_or_hide_here() : m.hide_here();
      if (drop?.plays.actions.length) return m.play_here();
    },
    canDrop: (target) => {
      if (
        choosingDestination ||
        (!source && (prompt?.type === "targets" || prompt?.type === "targetSubset"))
      ) {
        const location = automatedBoardLocation(state, target);
        return !locked && !!location && candidateIds.has(location);
      }
      return (
        !locked &&
        !choosingCost &&
        (!selection.target ||
          selection.target === target ||
          !!prompt ||
          (!!source && isPreparingSpell(source))) &&
        (!!source || !!prompt) &&
        (selection.intent !== "hide" ||
          !!hiddenOptions?.hides.some(
            (a) => a.location === automatedBoardLocation(state, target),
          )) &&
        (!hiddenChoice || selection.gesture === "drag") &&
        (source &&
        (movePlan || state.cards[source]?.zone === "board") &&
        plannedDrop(source, target)
          ? true
          : movePlan
            ? false
            : selection.moving && selection.moving.length > 1
              ? !!groupMove(target)
              : hiddenChoice
                ? !!hiddenDrop(target)?.hides.length || !!hiddenDrop(target)?.plays.actions.length
                : source
                  ? (() => {
                      if (!dropCache.has(target))
                        dropCache.set(
                          target,
                          (isPreparingSpell(source) &&
                            stagingZone(target) &&
                            sourceRoutes.actions.length > 0) ||
                            query(source, 1, target).actions.length > 0,
                        );
                      return dropCache.get(target)!;
                    })()
                  : choices.actions.some((action) => actionAtDrop(state, action, target, viewerId)))
      );
    },
    onCard: chooseCard,
    playAndHold: {
      available: (id) =>
        !isLocked() &&
        !movePlan &&
        !prompt &&
        query(id).actions.some((a) => a.type === "play" || a.type === "activate"),
      run: (id) => {
        if (
          isLocked() ||
          movePlan ||
          prompt ||
          !query(id).actions.some((a) => a.type === "play" || a.type === "activate")
        )
          return false;
        return beginSource(id, true);
      },
    },
    onZone: chooseZone,
    onDragStart: (id) => {
      if (isLocked() || prompt || choosingCost || (movePlan && state.cards[id]?.zone !== "board"))
        return;
      setPlayAndHold(false);
      setDropIssue(undefined);
      setStored({
        state,
        source: id,
        draft: null,
        limit: 40,
        gesture: "drag",
        moving: selection.moving?.includes(id) ? selection.moving : undefined,
      });
    },
    onDragCancel: close,
    onDrop: (id, target, options) => {
      if (isLocked() || prompt || choosingCost || actionState(id) === "unavailable") return false;
      if (options?.intent) {
        const drop = source === id && selection.gesture === "drag" && hiddenDrop(target);
        if (!drop || !drop.hides.length || !drop.plays.actions.length) return false;
        chooseHiddenIntent(options.intent, target);
        return true;
      }
      const plan = plannedDrop(id, target);
      if (plan) {
        // A single legal mover has no formation to edit. Keep the preview for groups.
        if (options?.quickMove && !movePlan && eligibleMovers(plan, viewerId).size === 1) {
          submit(plan.action, { gesture: "drop" });
          return true;
        }
        setStoredMove(plan.action.cards.length ? plan : undefined);
        clearSelection();
        return true;
      }
      if (movePlan) return false;
      if (selection.moving?.includes(id) && selection.moving.length > 1) {
        const action = groupMove(target);
        if (!action) return false;
        submit(action, { gesture: "drop" });
        return true;
      }
      const card = state.cards[id];
      const destination = automatedBoardLocation(state, target);
      if (card?.zone === "board" && getGameplayCard(card.cardId).kind === "unit" && destination) {
        // A direct drag identifies one unit. Suggested routes can also contain
        // group moves, which must not make this otherwise valid drop ambiguous.
        const action: Action = { type: "move", cards: [id], destination };
        if (applyAction(state, viewerId, action).ok) {
          submit(action, { gesture: "drop" });
          return true;
        }
      }
      const origin = stageOrigin(id);
      const pointer = lastPointer.current;
      const drop = source === id ? hiddenDrop(target) : undefined;
      if (drop) {
        if (drop.hides.length && drop.plays.actions.length)
          setStored({
            state,
            source: id,
            droppedAt: target,
            draft: null,
            limit: 40,
            pointer,
            origin,
          });
        else if (drop.hides.length || drop.plays.actions.length)
          chooseHiddenIntent(drop.hides.length ? "hide" : "play", target);
        else {
          clearSelection();
          return false;
        }
        return true;
      }
      const stage = isPreparingSpell(id) && stagingZone(target);
      const ability = isPreparingSpell(id) ? playAbility(state, state.cards[id]!) : undefined;
      if (ability?.modes?.length || ability?.repeat?.length) {
        setStored({ state, source: id, draft: null, limit: 40, origin, pointer });
        return true;
      }
      const next = query(id, 40, stage ? undefined : target);
      if (
        isPreparingSpell(id) &&
        next.actions.length &&
        (next.actions.length !== 1 ||
          next.more ||
          next.actions.some(
            (action) =>
              ("targets" in action && (action.targets?.flat().length ?? 0) > 1) ||
              ("costs" in action && !!action.costs?.length) ||
              ("destinations" in action && !!action.destinations?.length),
          ))
      ) {
        setStored({
          state,
          source: id,
          draft: null,
          limit: 40,
          origin,
          pointer,
          ...(target.startsWith("attach:") &&
          next.actions.some(
            (action) => "targets" in action && action.targets?.[0]?.includes(target.slice(7)),
          )
            ? next.actions.every(
                (action) => "targets" in action && action.targets?.[0]?.length === 1,
              )
              ? { targetGroups: [[target.slice(7)]] }
              : { pickedTargets: [target.slice(7)] }
            : {}),
        });
        return true;
      }
      // Multiple legal costs can share the same destination. Preserve the drop
      // and use the same destination-filtered routes as a tapped card.
      if (
        next.actions.length &&
        (next.actions.length > 1 || next.more) &&
        next.actions.every((action) => action.type === "play")
      ) {
        setStored({ state, source: id, target, draft: null, limit: 40, origin, pointer });
        return true;
      }
      if (next.actions.length !== 1 || next.more) {
        close();
        return false;
      }
      submit(next.actions[0]!, { source: id, target, gesture: "drop", origin, pointer });
      return true;
    },
  };
  const selectedSource = source
    ? (state.cards[source] ?? state.battlefields.find((field) => field.id === source))
    : undefined;
  const opened =
    prompt?.type !== "damage" &&
    prompt?.type !== "damageReplacement" &&
    !disabled &&
    !selection.returning &&
    (!!prompt ||
      !!selection.customPayment ||
      (!selection.gesture && !selection.selectingGroup && (!!source || !!selection.draft)));
  const effectSource =
    prompt?.type === "targets"
      ? prompt.trigger.source
      : prompt?.type === "triggerSubject"
        ? state.triggers.find((entry) => entry.id === prompt.trigger)?.source
        : prompt?.type === "finalizePlay"
          ? prompt.pending.original
          : state.resolution?.item.source;
  const entryCard =
    prompt?.type === "cards" && prompt.reason === "readyEntry"
      ? state.cards[prompt.options[0] ?? ""]
      : undefined;
  const effectCard = effectSource?.cardId ?? entryCard?.cardId;
  const titleSource = selectedSource ?? effectSource;
  function chooseDestination(id: string) {
    if (!source || isLocked()) return false;
    const location = choices.actions
      .flatMap((action) =>
        "destinations" in action
          ? action.destinations?.[destinationStep]
            ? [action.destinations[destinationStep]]
            : []
          : [],
      )
      .find((value) => value === id);
    if (!location) return false;
    const destinations = [...(selection.destinations ?? []), location];
    const next = automatedCardActions(state, source, {
      viewerId,
      limit: selection.limit,
      intent: selection.intent,
      targetGroups,
      completeTargets: true,
      finalization: selection.finalization,
      destinations,
    });
    const action = next.actions[0];
    if (!action) return false;
    const context = { destinations, targetsConfirmed: true };
    const complete =
      "destinations" in action && action.destinations?.length === destinations.length;
    if (
      complete &&
      next.actions.length === 1 &&
      !next.more &&
      !("costs" in action && action.costs?.length)
    )
      submit(action, context);
    else setStored({ ...selection, ...context, draft: null });
    return true;
  }
  const finishCost = (ids: string[]) => {
    if (!source || isLocked() || !costReady(ids)) return;
    const costs = [...(selection.costs ?? []), ids];
    const next = automatedCardActions(state, source, {
      viewerId,
      limit: selection.limit,
      intent: selection.intent,
      targetGroups,
      completeTargets: true,
      finalization: selection.finalization,
      destinations: selection.destinations,
      costs,
    });
    const action = next.actions[0];
    if (!action) return;
    const context = { costs, pickedCost: [], targetsConfirmed: true };
    if (
      next.actions.length === 1 &&
      !next.more &&
      "costs" in action &&
      action.costs?.length === costs.length
    )
      submit(action, context);
    else setStored({ ...selection, ...context, draft: null });
  };
  function finishTargetGroup(ids: string[]) {
    if (!source || isLocked()) return;
    const groups = [...targetGroups, ids];
    const exact = automatedCardActions(state, source, {
      viewerId,
      target: selection.target,
      limit: selection.limit,
      intent: selection.intent,
      targetGroups: groups,
      finalization: selection.finalization,
    });
    if (!exact.actions.length) return;
    const complete = exact.actions.every(
      (action) => "targets" in action && action.targets?.length === groups.length,
    );
    const context = {
      targetGroups: groups,
      pickedTargets: [],
      targetsConfirmed: complete,
      target: undefined,
      gesture: undefined,
    };
    const action = exact.actions[0]!;
    if (
      complete &&
      exact.actions.length === 1 &&
      !exact.more &&
      !("costs" in action && action.costs?.length) &&
      (!isPreparingSpell(source) || !("destinations" in action && action.destinations?.length))
    )
      submit(action, context);
    else setStored({ ...selection, ...context, draft: null });
  }
  const finishTargets = () => finishTargetGroup(selection.pickedTargets ?? []);
  const canFinishTargets =
    targetSet &&
    choices.actions.some((action) => {
      const ids = selection.pickedTargets ?? [];
      const group = "targets" in action ? action.targets?.[targetStep] : undefined;
      return group && group.length === ids.length && ids.every((id) => group.includes(id));
    });
  const finishLabel = selection.pickedTargets?.length
    ? m.confirm_value1_targetvalue2({
        value1: selection.pickedTargets.length,
        value2: selection.pickedTargets.length === 1 ? "" : "s",
      })
    : !canFinishTargets
      ? m.confirm_targets()
      : targetStep > 0
        ? m.skip_this_step()
        : m.choose_no_targets();
  const fundingShortcuts = choices.actions.filter(
    (action): action is Extract<Action, { type: "rune" }> => {
      if (action.type !== "rune" || source) return false;
      const resource = action.mode;
      if (prompt?.type === "payEnergy") return resource === "energy";
      if (prompt?.type === "payPower") return resource === "power";
      if (prompt?.type === "equipPayment")
        return prompt.options.some((option) => option.cost[resource] > 0);
      return (
        (prompt?.type === "effectPayment" || prompt?.type === "replacementPayment") &&
        prompt.cost[resource] > 0
      );
    },
  );
  const battlefieldDecision =
    (prompt?.type === "showdown" || prompt?.type === "token") &&
    prompt.locations.length > 0 &&
    prompt.locations.every(
      (id) =>
        id === "p1:base" ||
        id === "p2:base" ||
        state.battlefields.slice(0, 3).some((field) => field.id === id),
    );
  const directMoves =
    opened &&
    !prompt &&
    selectedSource &&
    !selection.draft &&
    !choices.more &&
    !selection.customPayment &&
    !selection.automatic &&
    visibleActions.length > 0 &&
    visibleActions.every(
      (action) =>
        action.type === "move" &&
        action.cards.length === 1 &&
        action.cards[0] === source &&
        !action.power &&
        !action.energyPayment,
    )
      ? visibleActions.filter((action) => action.type === "move")
      : undefined;
  const editableKeys = new Set([
    "type",
    "targets",
    "cards",
    "order",
    "ids",
    "allocations",
    "amount",
  ]);
  const triggerWithoutTargets =
    prompt?.type === "targets" &&
    !prompt.candidates.length &&
    !!prompt.trigger.ability.cardCosts?.length;
  const extraActions = visibleActions.filter(
    (action) =>
      selection.draft &&
      // Do not list paid/mode variants for every possible target. First pick
      // the physical cards, then show only variants for that exact selection.
      (action.type !== "chooseTargets" ||
        action.payCost === false ||
        !action.targets.flat().length ||
        (prompt?.type === "targets" && !prompt.candidates.length) ||
        (selection.draft.type === "chooseTargets" &&
          action.targets.every((ids, group) => {
            const picked =
              selection.draft?.type === "chooseTargets"
                ? selection.draft.targets[group]
                : undefined;
            return picked?.length === ids.length && ids.every((id) => picked.includes(id));
          }))) &&
      (action.type !== selection.draft.type ||
        Object.entries(action).some(
          ([key, value]) =>
            !editableKeys.has(key) &&
            value !== undefined &&
            (!Array.isArray(value) || value.length > 0),
        )),
  );
  const otherSourceActions = sourceTargeting
    ? visibleActions.filter((action) => !hasTargetStep(action))
    : [];
  const retained = selection.draft?.type === "chooseTargetSubset" ? selection.draft : undefined;
  const readyLimit =
    prompt?.type === "targets" &&
    targetSpec?.kind === "rune" &&
    targetSpec.min === 0 &&
    typeof targetSpec.max === "number" &&
    prompt.trigger.ability.effects.length === 1 &&
    prompt.trigger.ability.effects[0]?.type === "ready"
      ? targetSpec.max
      : undefined;
  const singleBoardPick =
    boardTargeting &&
    prompt?.type === "targets" &&
    prompt.candidates.length === 1 &&
    candidateIds.size > 0 &&
    targetSpec &&
    promptUsesDirectSelection(state) &&
    !prompt.trigger.ability.cardCosts?.length &&
    [...candidateIds].every(
      (id) => state.cards[id]?.zone === "board" && !state.cards[id]?.attachedTo,
    ) &&
    !source &&
    !selection.automatic &&
    selection.draft?.type === "chooseTargets" &&
    (targetSpec.max ?? 1) === 1;
  const skipPick =
    singleBoardPick &&
    visibleActions.find(
      (action) =>
        action.type === "chooseTargets" &&
        (action.payCost === false || !action.targets.flat().length),
    );
  function trayInstruction() {
    if (
      !prompt ||
      triggerWithoutTargets ||
      (pendingSpell && canFailPendingPlay && !choices.actions.length)
    )
      return;
    switch (prompt.type) {
      case "splitDamage":
        if (
          prompt.targets.length === 2 &&
          prompt.targets.every((id) => state.cards[id]?.zone === "board")
        )
          return m.rb_transfer_damage();
        return;
      case "token":
        if (prompt.amount && prompt.amount > 1 && !prompt.createSource && battlefieldDecision)
          return m.rb_place_tokens({ count: prompt.amount, card: matchCardName(prompt.cardId) });
        break;
      case "targets":
        if (readyLimit !== undefined) return m.rb_ready_runes({ max: readyLimit });
        if (!prompt.candidates.length || (boardTargeting && prompt.candidates.length > 1)) return;
        break;
      case "replacementPayment":
        if (prompt.exhaust && prompt.spendBuff)
          return m.rb_recall_cost({
            source: publicName(prompt.exhaust),
            unit: publicName(prompt.spendBuff),
          });
        break;
      case "selectCards":
        if (boardTargeting && nextEffect?.type === "playCard" && nextEffect.ignoreCost === "base")
          return m.rb_play_from_hand();
        return;
      case "harmReplacement":
        return m.rb_pending_might({
          unit: publicName(prompt.unit),
          amount: might(state, state.cards[prompt.unit]!),
        });
      case "effectPayment":
        if (prompt.movement) return m.rb_pay_for_move();
        break;
      case "deathReplacement":
        if (sacrificeTargets?.[0])
          return m.sacrifice_to_save_unit({ unit: publicName(sacrificeTargets[0].unit) });
        break;
      case "targetSubset":
        if (visibleActions.length !== 1 || choices.more) break;
        return;
      case "equipPayment":
      case "triggerSubject":
      case "spellChoices":
      case "inspectReplacement":
      case "playOrder":
      case "finalizePlay":
      case "inspectDeck":
      case "payPower":
      case "payEnergy":
        return;
    }
    return humanDecisionDescription(state);
  }
  // An unanswered trigger stages its source card in the focus so choosing a
  // target reads like a spell draft: card lifted out, aim line, same rails.
  const forced = useMemo(() => {
    if (
      prompt?.type !== "targets" ||
      more ||
      !actions.length ||
      source ||
      actions.some((a) => a.type !== "chooseTargets")
    )
      return;
    const skip = actions.every((a) => a.type === "chooseTargets" && a.payCost === false);
    const empty =
      new Set(actions.map((a) => JSON.stringify(a))).size === 1 &&
      prompt.candidates.length > 0 &&
      prompt.candidates.every((group) => !group.length) &&
      actions.every(
        (a) =>
          a.type === "chooseTargets" &&
          a.targets.every((group) => !group.length) &&
          !a.costs?.length &&
          a.payCost !== false &&
          !a.modes?.length &&
          !a.repeat?.length,
      );
    if ((!skip && !empty) || !applyAction(state, viewerId, actions[0]!).ok) return;
    const reason =
      skip && prompt.trigger.ability.cardCosts?.some((cost) => cost.type === "spendBuff")
        ? m.no_eligible_buff_to_spend()
        : skip
          ? m.cost_unavailable()
          : m.no_eligible_targets();
    return {
      action: actions[0]!,
      message: `${matchCardName(prompt.trigger.source.cardId)} · ${reason}`,
    };
  }, [state, prompt, more, actions, source, viewerId]);
  const forcedAttempt = useRef<GameState | undefined>(undefined);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!forced || locked || forcedAttempt.current === state) return;
    forcedAttempt.current = state;
    if (commitAction(forced.action, { automatic: true })) setNotice(forced.message);
  }, [state, forced, locked, commitAction]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const triggerStage = (() => {
    if (
      stagedDraft ||
      disabled ||
      selection.returning ||
      selection.gesture ||
      state.chain.length ||
      state.resolution ||
      prompt?.type !== "targets" ||
      !boardTargeting ||
      candidateIds.size === 0
    )
      return undefined;
    return {
      board: projectRiftboundPractice(state, viewerId),
      pending: {
        id: `choosing:${prompt.trigger.id}`,
        card: prompt.trigger.source.id,
        controller: prompt.trigger.controller,
        resolving: false,
      },
      aim: {
        targetSelectors: [...candidateIds].map((id) => `[data-riftbound-card="${CSS.escape(id)}"]`),
      },
    } satisfies DraftSpellStage;
  })();
  const funding = fundingShortcuts.length > 0 && !selection.automatic && (
    <RiftboundFunding
      state={state}
      sources={fundingShortcuts}
      actions={visibleActions}
      locked={locked}
      onFund={submit}
      onPlan={(batch) => {
        if (isLocked()) return;
        pendingIntent.current = state;
        if (!onPayment(batch)) pendingIntent.current = undefined;
      }}
    />
  );
  const fundedAmount =
    !!selection.draft && (prompt?.type === "payPower" || prompt?.type === "payEnergy");
  const spendDraft =
    fundedAmount &&
    !selection.automatic &&
    (selection.draft?.type === "payPower" || selection.draft?.type === "payEnergy")
      ? selection.draft
      : undefined;
  const spend = spendDraft && paymentAmountChoices(state, spendDraft);
  return {
    interaction,
    settings: (
      <RiftboundPrioritySettings
        preferences={priorityPreferences(state, viewerId)}
        disabled={priorityDisabled || !!state.winner || pendingIntent.current === state}
        onChange={commitAction}
      />
    ),
    staging: stagedDraft
      ? ({
          board: stagedDraft.board,
          pending: {
            id: `draft:${stagedDraft.id}`,
            card: stagedDraft.id,
            controller: viewerId,
            resolving: false,
          },
          travel: selection.origin
            ? {
                from: selection.origin,
                returning: selection.returning,
                reducedMotion: !!reduced,
                onReturned: clearSelection,
              }
            : undefined,
          aim:
            !selection.returning && !selection.automatic && candidateIds.size > 0
              ? {
                  targetSelectors: aimingSelectors,
                  initialPoint: aimingPoint,
                }
              : undefined,
        } satisfies DraftSpellStage)
      : triggerStage,
    controls: (
      <>
        {dropIssue?.state === state && (
          <p className="riftbound-board-error" role="alert">
            {dropIssue.message}
          </p>
        )}
        {!showCombatControls && (
          <div
            className="riftbound-turn-control"
            aria-label={m.turn_controls()}
            data-decision={
              state.winner
                ? "finished"
                : riftboundDecider(state) === viewerId
                  ? "local"
                  : "opponent"
            }
          >
            <span className="riftbound-turn-status">
              {m.turn_label()} {state.turn}
              {state.winner && ` · ${state.winner === viewerId ? m.you_won() : m.opponent_won()}`}
            </span>
            {state.resolution ? (
              <small>
                {m.resolving_label()} {matchCardName(state.resolution.item.source.cardId)}
                {prompt &&
                  riftboundDecider(state) === viewerId &&
                  " · Make your choice to continue."}
              </small>
            ) : !reactionWindow && !prompt && !!state.chain.length ? (
              <small>
                {m.respond_to()} {matchCardName(state.chain.at(-1)!.source.cardId)}
                {advance && " · Play a response or pass priority to continue."}
              </small>
            ) : null}
            <div className="riftbound-turn-action-row riftbound-showdown-buttons">
              <div className="riftbound-showdown-tools">
                {passTimerControl ? (
                  <RiftboundPassTimerButton timer={passTimerControl} />
                ) : takeback ? (
                  <Tooltip
                    label={m.take_back_last_move()}
                    events={{ hover: true, focus: true, touch: true }}
                    withinPortal
                  >
                    <button
                      className="riftbound-sigil-button"
                      disabled={priorityDisabled || takeback.disabled}
                      onClick={takeback.run}
                      aria-label={m.take_back_last_move()}
                    >
                      <IconArrowBackUp size={20} />
                    </button>
                  </Tooltip>
                ) : null}
                <RiftboundPriorityControls
                  preferences={priorityPreferences(state, viewerId)}
                  disabled={priorityDisabled || !!state.winner || pendingIntent.current === state}
                  onChange={commitAction}
                />
              </div>
              {movePlan && (
                <button
                  type="button"
                  className="riftbound-phone-cancel"
                  aria-label={m.cancel_move()}
                  disabled={locked}
                  onClick={cancelMove}
                >
                  {m.cancel()}
                </button>
              )}
              {movePlan && (
                <RiftboundPrimaryButton
                  className="riftbound-confirm-before-pass"
                  disabled={locked}
                  aria-label={m.confirm_move_value1_value2({
                    value1: movePlan.action.cards.length,
                    value2:
                      movePlan.action.cards.length === 1 ? m.unit_singular() : m.unit_plural(),
                  })}
                  onClick={confirmMove}
                >
                  {m.confirm()} <RiftboundUnitCount count={movePlan.action.cards.length} />
                </RiftboundPrimaryButton>
              )}
              <RiftboundTimingIndicator
                timing={timing}
                viewerId={viewerId}
                label={combatView.passLabel}
                fallbackStatus={combatView.title}
                advance={movePlan ? undefined : passAdvance}
                timer={passTimerControl}
                waitingReason={movePlan ? m.confirm_or_cancel_your_move() : waitingReason}
              />
            </div>
          </div>
        )}
        {!locked && !sacrificeTargets && (
          <RiftboundBoardDecisionAnchors
            state={state}
            actions={visibleActions}
            entities={decisionEntities}
            remaking={!!selection.remaking}
            candidates={candidateIds}
            onSubmit={submit}
            onTarget={chooseCard}
          />
        )}
        {(choosingDestination || costChoice) && !prompt && !selection.automatic && (
          <button
            className="riftbound-cancel-destination"
            type="button"
            onClick={close}
            aria-label={m.cancel()}
            title={m.cancel()}
          >
            <X size={23} aria-hidden="true" />
          </button>
        )}
        {source &&
          (pendingSpell || (multipleTargetSteps && orderedTargets)) &&
          sourceTargeting &&
          boardTargeting &&
          !targetsComplete &&
          !selection.automatic && (
            <div className="riftbound-target-caption" role="status">
              <strong>{publicName(source)}</strong> ·{" "}
              {multipleTargetSteps
                ? m.target_on_board({ step: targetStep + 1 })
                : m.rb_pick_target()}
            </div>
          )}
        {notice && (
          <div className="riftbound-decision-notice" role="status">
            <CheckCheck size={18} aria-hidden="true" />
            {notice}
          </div>
        )}
        <RiftboundShowdownHud
          timing={timing}
          waitingReason={waitingReason}
          viewerId={viewerId}
          showCombatControls={showCombatControls}
          state={state}
          busy={priorityDisabled || !!selection.automatic}
          advance={passAdvance}
          replacementOnCard={(option) => {
            const action = option.source && directActions.get(option.source.id);
            return action?.type === "chooseDamageReplacement" && action.replacement === option.id;
          }}
          damage={damagePreview}
          damageAutomatic={automaticDamage}
          damagePriority={damagePriority}
          damageOrder={damageOrder}
          damageBoardControls={damageBoardControls}
          onPrioritizeDamage={changeOutcome}
          onReorderDamage={reorderDamage}
          damageChangeable={candidateIds.size > 0}
          damageSurvivalChoice={survivalChoice}
          damageChoiceGroup={
            [...candidateIds].every((id) => formationRanks.get(id) === 2)
              ? m.backline()
              : [...candidateIds].every((id) => formationRanks.get(id) === 0)
                ? m.tank()
                : undefined
          }
          damageChanged={!!changedDamage}
          damageOrderEditor={
            damagePlans?.complete === false && selection.draft?.type === "assignDamage" ? (
              <RiftboundPromptChoice
                state={state}
                draft={selection.draft}
                boardTargeting={false}
                onChange={(draft) => {
                  if (!isLocked()) setDraft(draft);
                }}
                onChoose={(draft) => {
                  if (!isLocked()) setDraft(draft);
                }}
              />
            ) : undefined
          }
          takeback={passTimerControl ? undefined : takeback}
          passTimer={passTimerControl}
          onReplacement={(replacement) => {
            if (!isLocked()) submit({ type: "chooseDamageReplacement", replacement });
          }}
          onConfirmDamage={confirmDamage}
          onResetDamage={resetDamage}
          priorityControl={
            <RiftboundPriorityControls
              preferences={priorityPreferences(state, viewerId)}
              disabled={priorityDisabled || !!state.winner || pendingIntent.current === state}
              onChange={commitAction}
            />
          }
        />
        {opened && hiddenChoice && !selection.automatic && (
          <div
            className="riftbound-choice-dismiss"
            aria-hidden="true"
            onPointerDown={(event) => event.preventDefault()}
            onClick={close}
          />
        )}
        <RiftboundDecisionLayer key={selection.gesture ? "gesture" : "click"}>
          {directMoves && selectedSource ? (
            <RiftboundMovePopover
              key={selectedSource.id}
              state={state}
              source={selectedSource}
              actions={directMoves}
              viewerId={viewerId}
              disabled={locked}
              onChoose={submit}
              onClose={close}
            />
          ) : null}
          {opened && !directMoves && (
            <motion.section
              ref={setSurface}
              className="riftbound-card-action-surface"
              aria-label={m.card_action()}
              data-hidden-choice={(hiddenChoice && !selection.automatic) || undefined}
              data-prompt={!!prompt && !source}
              data-payment={paying || undefined}
              data-chain-choice={tapChain || undefined}
              data-card-pick={
                sacrificeTargets ? "deathReplacement" : cardOnBoard ? prompt.reason : undefined
              }
              data-board-choice={boardTargeting && (!!prompt || !!source)}
              data-hand-choice={
                (choosingCost && costSpec?.type === "discard") ||
                ((choosingCards || prompt?.type === "targets" || !!subsetChoices) &&
                  candidateIds.size > 0 &&
                  [...candidateIds].every((id) => state.cards[id]?.zone === "hand"))
              }
              style={
                !prompt &&
                !selection.automatic &&
                (hiddenChoice || selection.intent === "hide") &&
                anchor &&
                !choosingCost
                  ? { left: anchor.left, top: anchor.top, right: "auto", bottom: "auto" }
                  : undefined
              }
              initial={{ opacity: 0, y: reduced ? 0 : 8, scale: reduced ? 1 : 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: reduced ? 0 : 5, transition: { duration: reduced ? 0 : 0.1 } }}
              transition={{ duration: reduced ? 0 : 0.16 }}
              onKeyDown={(event) => {
                if (event.key === "Escape" && !pendingSpell && (!prompt || source)) close();
              }}
            >
              <RiftboundDecisionTray
                phoneContent={
                  prompt?.type === "targets" &&
                  readyLimit !== undefined &&
                  prompt.candidates.length === 1 &&
                  selection.draft?.type === "chooseTargets" &&
                  !prompt.trigger.ability.cardCosts?.length &&
                  !selection.automatic &&
                  !source ? (
                    <RiftboundRuneChoice
                      state={state}
                      draft={selection.draft}
                      candidates={prompt.candidates[0]!}
                      max={readyLimit}
                      locked={locked}
                      onPick={chooseCard}
                      onConfirm={submit}
                    />
                  ) : tapChain ? (
                    <p className="riftbound-action-hint">{m.choose_a_highlighted_card()}</p>
                  ) : undefined
                }
                compact={
                  spendDraft && spend?.amounts && spend.available > 0 && spend.available <= 4 ? (
                    <span
                      className="riftbound-phone-pick"
                      data-spend
                      role="group"
                      aria-label={m.choose_unit_to_spend({ unit: spend.unit })}
                    >
                      <span>{spend.unit}</span>
                      {spend.amounts.map((amount) => {
                        const action = { ...spendDraft, amount };
                        return (
                          <button
                            type="button"
                            key={amount}
                            aria-label={m.spend_amount_unit({ amount, unit: spend.unit })}
                            disabled={locked || !applyAction(state, viewerId, action).ok}
                            onClick={() => submit(action)}
                          >
                            {amount || m.skip()}
                          </button>
                        );
                      })}
                    </span>
                  ) : choosingDestination &&
                    !prompt &&
                    !selection.automatic &&
                    !destinationStep &&
                    !choices.more &&
                    editPreviousTarget ? (
                    <span className="riftbound-phone-pick">{editPreviousTarget}</span>
                  ) : triggerWithoutTargets &&
                    directActions.size > 0 &&
                    !selection.automatic &&
                    visibleActions.length > 0 &&
                    visibleActions.every(
                      (action) => action.type === "chooseTargets" && action.payCost === false,
                    ) ? (
                    <span className="riftbound-phone-pick">
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => submit(visibleActions[0]!)}
                      >
                        {prompt.trigger.ability.cardCosts?.some((cost) => cost.type === "spendBuff")
                          ? m.keep_buff()
                          : m.skip()}
                      </button>
                    </span>
                  ) : retained &&
                    subsetChoices?.length === 1 &&
                    boardTargeting &&
                    candidateIds.size > 0 ? (
                    <span className="riftbound-phone-pick">
                      <button
                        type="button"
                        disabled={locked || !applyAction(state, viewerId, retained).ok}
                        onClick={() => submit(retained)}
                      >
                        {m.keep_targets()} · {retained.targets.flat().length}
                      </button>
                    </span>
                  ) : source &&
                    sourceTargeting &&
                    (tapChain || boardTargeting) &&
                    !targetsComplete &&
                    !choosingCost &&
                    !choosingDestination &&
                    !choosingFinalization &&
                    (!editPreviousTarget || (boardTargeting && orderedTargets)) &&
                    !otherSourceActions.length &&
                    !choices.more &&
                    !selection.automatic ? (
                    <span className="riftbound-phone-pick" data-source-pick>
                      {editPreviousTarget && (
                        <button
                          type="button"
                          disabled={locked}
                          aria-label={m.rb_undo_pick()}
                          title={m.rb_undo_pick()}
                          onClick={undoTarget}
                        >
                          <IconArrowBackUp size={18} aria-hidden="true" />
                        </button>
                      )}
                      {targetSet && (
                        <button
                          type="button"
                          aria-label={finishLabel}
                          title={finishLabel}
                          disabled={!canFinishTargets || locked}
                          onClick={finishTargets}
                        >
                          {selection.pickedTargets?.length || !canFinishTargets ? (
                            <Check size={18} />
                          ) : (
                            <SkipForward size={18} />
                          )}
                        </button>
                      )}
                      {pendingSpell ? (
                        canFailPendingPlay && (
                          <button
                            type="button"
                            aria-label={m.rb_skip_play()}
                            title={m.rb_skip_play()}
                            disabled={locked}
                            onClick={() => submit({ type: "cancelPlay" })}
                          >
                            <SkipForward size={18} />
                          </button>
                        )
                      ) : (
                        <button type="button" aria-label={m.cancel()} onClick={close}>
                          <X size={17} />
                        </button>
                      )}
                    </span>
                  ) : (prompt?.type === "harmReplacement" || prompt?.type === "deathReplacement") &&
                    directActions.size > 0 &&
                    !visibleActions.length &&
                    boardTargeting &&
                    !selection.automatic ? (
                    <span className="riftbound-phone-pick">
                      {prompt.type === "harmReplacement" && <span>{m.apply_first()}</span>}
                    </span>
                  ) : prompt?.type === "triggerSubject" &&
                    boardTargeting &&
                    !selection.automatic ? (
                    <span className="riftbound-phone-pick" />
                  ) : prompt?.type === "selectCards" &&
                    nextEffect?.type === "playCard" &&
                    nextEffect.ignoreCost === "base" &&
                    boardTargeting &&
                    !source &&
                    prompt.max === 1 &&
                    selection.draft?.type === "chooseCards" &&
                    !selection.automatic &&
                    candidateIds.size > 0 ? (
                    <span className="riftbound-phone-pick" data-hand-pick>
                      {prompt.min === 0 && (
                        <button
                          type="button"
                          disabled={locked}
                          aria-label={m.rb_skip_play()}
                          title={m.rb_skip_play()}
                          onClick={() => submit({ type: "chooseCards", cards: [] })}
                        >
                          <SkipForward size={18} />
                        </button>
                      )}
                    </span>
                  ) : prompt?.type === "cards" &&
                    prompt.reason === "discard" &&
                    boardTargeting &&
                    candidateIds.size > 0 &&
                    !source &&
                    selection.draft?.type === "chooseCards" &&
                    !selection.automatic &&
                    prompt.min === prompt.max &&
                    prompt.min > 0 ? (
                    <span className="riftbound-phone-pick" data-hand-pick>
                      <Trash2 size={16} aria-label={m.discard()} /> {selection.draft.cards.length}/
                      {prompt.max}
                    </span>
                  ) : singleBoardPick ? (
                    <span className="riftbound-phone-pick">
                      {skipPick && (
                        <button type="button" disabled={locked} onClick={() => submit(skipPick)}>
                          {m.skip()}
                        </button>
                      )}
                    </span>
                  ) : costChoice ? (
                    <span className="riftbound-phone-pick">
                      {plays.map((action) => (
                        <PhonePayment
                          key={String(!!action.payAdditional)}
                          state={state}
                          action={action}
                          disabled={locked}
                          onChoose={() => submit(action)}
                        />
                      ))}
                    </span>
                  ) : undefined
                }
                sourceId={hiddenChoice || selection.intent === "hide" ? undefined : source}
                titleSource={titleSource}
                illustration={
                  titleSource
                    ? riftboundCardsByCanonicalId.get(titleSource.cardId)?.printings[0]?.imageUrl
                    : prompt?.type === "deathReplacement" && prompt.options[0]
                      ? decisionEntities?.get(prompt.options[0].unit)?.imageUrl
                      : undefined
                }
                preferredDock={
                  activations.size > 0 ||
                  inspectBase ||
                  (boardTargeting &&
                    candidateIds.size > 0 &&
                    [...candidateIds].every(
                      (id) =>
                        state.cards[id]?.location === `${viewerId}:base` ||
                        state.players[viewerId].hand.includes(id),
                    ))
                    ? "top"
                    : "bottom"
                }
                prompt={prompt}
                title={
                  titleSource
                    ? matchCardName(titleSource.cardId)
                    : prompt
                      ? humanDecisionDescription(state)
                      : m.choose_an_action()
                }
                onClose={!pendingSpell && (!prompt || source) ? close : undefined}
                rulesText={
                  effectCard &&
                  prompt &&
                  (prompt.type !== "targets" ||
                    prompt.candidates.length > 1 ||
                    (!boardTargeting && !triggerWithoutTargets))
                    ? matchRulesText(effectCard, getGameplayCard(effectCard).rulesText)
                    : undefined
                }
                instruction={trayInstruction()}
                inspection={prompt?.type === "inspectDeck" && !prompt.orderRemainder}
              >
                {prompt?.type === "targetSubset" &&
                  visibleActions.length === 1 &&
                  visibleActions[0]?.type === "chooseTargetSubset" &&
                  !visibleActions[0].targets.flat().length &&
                  !choices.more && <p>{m.no_targets_can_be_kept()}</p>}
                {subsetChoices && subsetChoices.length > 1 && (
                  <div className="riftbound-target-groups">
                    {subsetChoices.map((ids, group) => (
                      <button
                        key={group}
                        className="riftbound-game-link"
                        aria-pressed={targetGroup === group}
                        disabled={locked || !ids.length}
                        onClick={() => setStored({ ...selection, targetGroup: group })}
                      >
                        {m.target_group()} {group + 1}
                      </button>
                    ))}
                  </div>
                )}
                {prompt?.type === "targets" && prompt.candidates.length > 1 && (
                  <div className="riftbound-target-groups">
                    {prompt.candidates.map((_, group) => (
                      <button
                        key={group}
                        className="riftbound-game-link"
                        aria-pressed={(selection.targetGroup ?? 0) === group}
                        disabled={
                          locked ||
                          prompt.candidates
                            .slice(0, group)
                            .some(
                              (_, prior) =>
                                selection.draft?.type !== "chooseTargets" ||
                                (selection.draft.targets[prior]?.length ?? 0) <
                                  (prompt.trigger.ability.targets?.[prior]
                                    ? targetMinimum(
                                        state,
                                        prompt.trigger.ability.targets[prior],
                                        prompt.trigger.controller,
                                        prompt.trigger.source,
                                        selection.draft.targets,
                                      )
                                    : 1),
                            )
                        }
                        onClick={() => setStored({ ...selection, targetGroup: group })}
                      >
                        {(() => {
                          const spec = prompt.trigger.ability.targets?.[group];
                          const picks =
                            selection.draft?.type === "chooseTargets"
                              ? selection.draft.targets[group]
                              : undefined;
                          return picks?.length
                            ? `${group + 1} · ${picks.map(publicName).join(", ")}`
                            : `${group + 1} · ${spec?.min === 0 ? m.optional() : ""}${spec?.relation === "enemy" ? "enemy " : ""}${spec?.kind ?? "target"}`;
                        })()}
                      </button>
                    ))}
                  </div>
                )}
                {source &&
                  !hiddenChoice &&
                  !selection.automatic &&
                  choices.actions.some(
                    (action) => action.type === "play" || action.type === "activate",
                  ) && (
                    <button
                      type="button"
                      className="riftbound-play-and-hold"
                      role="checkbox"
                      aria-checked={playAndHold}
                      disabled={locked}
                      onClick={() => setPlayAndHold(!playAndHold)}
                    >
                      <Hand size={15} aria-hidden="true" /> {m.play_and_hold()}{" "}
                      <span aria-hidden="true">{playAndHold ? m.on() : m.off()}</span>
                    </button>
                  )}
                {!fundedAmount && funding}
                {selection.customPayment && selection.draft ? (
                  <HumanActionControls
                    viewerId={viewerId}
                    state={state}
                    actions={[]}
                    more={false}
                    onMore={onMore}
                    contextual
                    paymentOnly
                    draft={selection.draft}
                    onDraftChange={(draft) => setStored({ ...selection, draft })}
                    onCancel={close}
                    onAction={(action) => {
                      if (!isLocked()) {
                        pendingIntent.current = state;
                        if (onAction(action)) setStored({ state, draft: null, limit: 40 });
                        else pendingIntent.current = undefined;
                      }
                    }}
                    onPayment={(commands) => {
                      if (!isLocked()) {
                        pendingIntent.current = state;
                        if (onPayment(commands)) setStored({ state, draft: null, limit: 40 });
                        else pendingIntent.current = undefined;
                      }
                    }}
                  />
                ) : hiddenChoice && hiddenOptions && source && !selection.automatic ? (
                  <HiddenActionChoices
                    state={state}
                    source={source}
                    options={
                      selection.droppedAt
                        ? (hiddenDrop(selection.droppedAt) ?? hiddenOptions)
                        : hiddenOptions
                    }
                    atDestination={!!selection.droppedAt}
                    onPreview={(intent) => {
                      if (selection.droppedAt && intent !== selection.previewIntent)
                        setStored((current) =>
                          current?.state === state && current.droppedAt === selection.droppedAt
                            ? { ...current, previewIntent: intent }
                            : current,
                        );
                    }}
                    onChoose={chooseHiddenIntent}
                  />
                ) : selection.intent === "hide" && !selection.automatic ? (
                  selection.target ? (
                    hiddenOptions?.hides
                      .filter(
                        (a) => a.location === automatedBoardLocation(state, selection.target!),
                      )
                      .map((action) => (
                        <Button key={action.payment ?? "power"} onClick={() => submit(action)}>
                          {m.pay_1()} {action.payment === "energy" ? m.energy() : m.power()}
                        </Button>
                      ))
                  ) : (
                    <p>{m.choose_a_highlighted_battlefield()}</p>
                  )
                ) : prompt?.type === "spellChoices" && !selection.remaking ? (
                  <>
                    {state.chain
                      .filter((item) => item.id === prompt.chainItem)
                      .map((item) => (
                        <div
                          className="riftbound-current-targets"
                          key={item.id}
                          aria-label={m.current_spell_targets()}
                        >
                          {targetPortrait(item.source.id)}{" "}
                          <ArrowRight size={17} aria-hidden="true" />
                          {item.targets.flat().length
                            ? item.targets
                                .flat()
                                .map((ref, index) => (
                                  <span key={index}>{targetPortrait(ref.id)}</span>
                                ))
                            : m.no_targets()}
                        </div>
                      ))}
                    <DecisionOptions
                      label={m.spell_targets()}
                      options={[
                        {
                          id: "keep",
                          label: m.keep_current_choices(),
                          icon: <Check size={17} />,
                          disabled: locked,
                        },
                        {
                          id: "change",
                          label: m.choose_new_targets(),
                          icon: <Crosshair size={17} />,
                          disabled: locked,
                        },
                      ]}
                      onChoose={(id) =>
                        id === "keep"
                          ? submit({ type: "keepChoices" })
                          : setStored({ ...selection, remaking: true, draft: null })
                      }
                    />
                  </>
                ) : selection.automatic ? (
                  <div>
                    {payment?.pending && (
                      <p className="riftbound-action-pending" role="status">
                        {m.paying_resources()}
                      </p>
                    )}
                    {(payment?.error || (payment?.result && payment.result.status !== "ready")) && (
                      <>
                        <p role="alert">
                          {payment.error ??
                            (payment.result && payment.result.status !== "ready"
                              ? payment.result.reason
                              : m.payment_could_not_be_prepared())}
                        </p>
                        <button
                          className="riftbound-game-link"
                          onClick={pendingSpell ? clearSelection : close}
                        >
                          {m.cancel()}
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <>
                    {needsFinalization && selection.finalization && !selection.automatic && (
                      <Button
                        variant="subtle"
                        onClick={() =>
                          setStored({
                            ...selection,
                            finalization: undefined,
                            costs: undefined,
                            pickedCost: undefined,
                            pickedTargets: undefined,
                            targetGroups: undefined,
                            destinations: undefined,
                            targetsConfirmed: false,
                            target: undefined,
                            draft: null,
                          })
                        }
                      >
                        {m.change_spell_options()}
                      </Button>
                    )}
                    {pendingSpell && !choices.actions.length && canFailPendingPlay ? (
                      <p className="riftbound-action-hint" role="status">
                        {source ? publicName(source) : m.this_spell()} {m.has_no_legal_play()}
                      </p>
                    ) : choosingFinalization ? (
                      <>
                        <p className="riftbound-action-hint">{m.choose_how_to_play_this_spell()}</p>
                        {finalizationChoices.options.map((choice, index) => (
                          <Button
                            key={index}
                            variant="light"
                            onClick={() =>
                              setStored({
                                ...selection,
                                finalization: choice,
                                costs: undefined,
                                pickedCost: undefined,
                                pickedTargets: undefined,
                                targetGroups: undefined,
                                destinations: undefined,
                                targetsConfirmed: false,
                                target: undefined,
                                draft: null,
                              })
                            }
                          >
                            {[
                              ...(choice.modes ?? []).map((mode) =>
                                choiceLabel(
                                  sourceAbility?.modes?.[mode]?.label ??
                                    m.mode_value1({ value1: mode + 1 }),
                                ),
                              ),
                              ...(!remakingItem && sourceAbility?.repeat?.length
                                ? [
                                    choice.repeat?.length
                                      ? choice.repeat.length === 1
                                        ? m.repeat_once()
                                        : m.repetitions({ count: choice.repeat.length })
                                      : m.no_repeat(),
                                  ]
                                : []),
                            ].join(" · ")}
                          </Button>
                        ))}
                        {finalizationChoices.more && (
                          <Button
                            variant="subtle"
                            onClick={() => setStored({ ...selection, limit: selection.limit + 40 })}
                          >
                            {m.more_spell_options()}
                          </Button>
                        )}
                      </>
                    ) : choosingDestination ? (
                      <>
                        <p className="riftbound-action-hint" role="status">
                          {m.choose_a_highlighted_destination_on_the_board()}
                        </p>
                        {editPreviousTarget}
                        {destinationStep > 0 && (
                          <Button
                            variant="subtle"
                            onClick={() =>
                              setStored({
                                ...selection,
                                destinations: selection.destinations?.slice(0, -1),
                                draft: null,
                              })
                            }
                          >
                            {m.previous_destination()}
                          </Button>
                        )}
                      </>
                    ) : choosingCost ? (
                      <>
                        <p className="riftbound-action-hint" role="status">
                          {costVerb} {m.cards_to_pay_the_additional_cost()}
                        </p>
                        {editPreviousTarget}
                        <Button
                          disabled={
                            locked ||
                            !selection.pickedCost?.length ||
                            !costReady(selection.pickedCost)
                          }
                          onClick={() => finishCost(selection.pickedCost ?? [])}
                        >
                          {m.pay_selected_cost()}
                        </Button>
                        {costReady([]) && (
                          <Button variant="subtle" disabled={locked} onClick={() => finishCost([])}>
                            {costSpec?.optional ? m.decline_optional_cost() : m.continue()}
                          </Button>
                        )}
                      </>
                    ) : triggerWithoutTargets ? (
                      <>
                        <p className="riftbound-action-hint">
                          <RiftboundRulesText
                            text={
                              matchRulesText(
                                prompt.trigger.source.cardId,
                                getGameplayCard(prompt.trigger.source.cardId).rulesText,
                              ) ?? ""
                            }
                            omitReminderText
                          />
                        </p>
                        {!choices.more &&
                          !directActions.size &&
                          visibleActions.length > 0 &&
                          visibleActions.every(
                            (a) => a.type === "chooseTargets" && a.payCost === false,
                          ) && (
                            <p className="riftbound-action-hint">
                              {prompt.trigger.ability.cardCosts?.length === 1 &&
                              prompt.trigger.ability.cardCosts[0]?.type === "spendBuff"
                                ? m.no_eligible_buff_to_spend_label()
                                : m.you_can_t_pay_for_this_ability()}
                            </p>
                          )}
                        {!choices.more &&
                        !directActions.size &&
                        visibleActions.length === 1 &&
                        visibleActions[0]?.type === "chooseTargets" &&
                        visibleActions[0].payCost === false ? (
                          <Button disabled={locked} onClick={() => submit(visibleActions[0]!)}>
                            {m.continue()}
                          </Button>
                        ) : (
                          <RiftboundActionOptions
                            state={state}
                            actions={visibleActions}
                            more={choices.more}
                            onMore={onMore}
                            onChoose={submit}
                          />
                        )}
                      </>
                    ) : prompt && selection.draft ? (
                      <>
                        <RiftboundPromptChoice
                          state={state}
                          draft={selection.draft}
                          boardTargeting={boardTargeting}
                          offboardIds={offboardIds}
                          onTarget={chooseCard}
                          emptyBoardTargets={candidateIds.size === 0}
                          battlefieldTargets={
                            candidateIds.size > 0 &&
                            [...candidateIds].every((id) =>
                              state.battlefields.some((field) => field.id === id),
                            )
                          }
                          onChange={setDraft}
                          onChoose={submit}
                        />
                        {fundedAmount && funding}
                        {(extraActions.length > 0 || choices.more) && (
                          <RiftboundActionOptions
                            state={state}
                            actions={extraActions}
                            more={choices.more}
                            onMore={onMore}
                            onChoose={submit}
                          />
                        )}
                      </>
                    ) : sourceTargeting ? (
                      <>
                        <p className="riftbound-action-hint" role="status">
                          {multipleTargetSteps
                            ? (targetSet
                                ? boardTargeting
                                  ? m.target_group_on_board
                                  : m.target_group_below
                                : boardTargeting
                                  ? m.target_on_board
                                  : m.target_below)({ step: targetStep + 1 })
                            : boardTargeting
                              ? m.choose_a_highlighted_target_on_the_board()
                              : m.choose_a_target_below()}
                        </p>
                        {!boardTargeting && (
                          <RiftboundTargetChoices
                            state={state}
                            viewerId={viewerId}
                            ids={offboardIds}
                            selected={selection.pickedTargets ?? []}
                            onChoose={chooseCard}
                          />
                        )}
                        {otherSourceActions.length > 0 && (
                          <RiftboundActionOptions
                            state={state}
                            actions={otherSourceActions}
                            more={false}
                            onMore={onMore}
                            onChoose={submit}
                          />
                        )}
                        {editPreviousTarget}
                        {targetSet && (
                          <Button disabled={!canFinishTargets || locked} onClick={finishTargets}>
                            {finishLabel}
                          </Button>
                        )}
                        {choices.more && (
                          <Button
                            variant="subtle"
                            onClick={() => setStored({ ...selection, limit: selection.limit + 40 })}
                          >
                            {m.show_more_targets()}
                          </Button>
                        )}
                      </>
                    ) : (
                      <>
                        {source &&
                          !pendingSpell &&
                          choices.actions.some(
                            (a) => a.type === "move" || (a.type === "play" && a.location),
                          ) && (
                            <p className="riftbound-action-hint">
                              {m.choose_a_destination_on_the_board_or_an_action_below()}
                            </p>
                          )}
                        {!sacrificeTargets && !battlefieldDecision && (
                          <RiftboundActionOptions
                            state={state}
                            actions={visibleActions}
                            more={choices.more}
                            onMore={() =>
                              source
                                ? setStored({ ...selection, limit: selection.limit + 40 })
                                : onMore()
                            }
                            onChoose={submit}
                          />
                        )}
                      </>
                    )}
                    {canFailPendingPlay && (
                      <Button
                        disabled={locked}
                        variant="subtle"
                        onClick={() => submit({ type: "cancelPlay" })}
                      >
                        {choices.actions.length ? m.rb_skip_play() : m.continue_parent_effect()}
                      </Button>
                    )}
                    {(choosingCost || choosingDestination) && choices.more && (
                      <Button
                        variant="subtle"
                        onClick={() => setStored({ ...selection, limit: selection.limit + 40 })}
                      >
                        {choosingCost ? m.show_more_cost_choices() : m.show_more_destinations()}
                      </Button>
                    )}
                  </>
                )}
              </RiftboundDecisionTray>
            </motion.section>
          )}
        </RiftboundDecisionLayer>
      </>
    ),
  };
}

// Quote the actual destination and modifiers. Never derive the price from printed art.
function PhonePayment({
  state,
  action,
  disabled,
  onChoose,
}: {
  state: GameState;
  action: Extract<Action, { type: "play" }>;
  disabled: boolean;
  onChoose: () => void;
}) {
  const player = riftboundDecider(state);
  const price = useMemo(() => previewPlayPrice(state, player, action), [state, player, action]);
  const { behavior, domains } = getGameplayCard(state.cards[action.card]!.cardId);
  const domain = domains.length === 1 ? domains[0] : undefined;
  const extra = action.payAdditional;
  const label = extra ? m.additional_cost() : m.play_card();
  const trigger = behavior?.triggers?.find((t) => t.event === "play" && t.requiresAdditionalCost);
  const effect = trigger?.effects.length === 1 ? trigger.effects[0] : undefined;
  const benefit = !extra
    ? m.play()
    : effect?.type === "draw" && typeof effect.amount === "number"
      ? m.draw_amount({ amount: effect.amount })
      : effect?.type === "buff"
        ? m.buff()
        : effect?.type === "modify" && typeof effect.amount === "number"
          ? m.might_might({ might: effect.amount })
          : behavior?.additionalCost?.entersReady
            ? m.ready()
            : label;
  const cost =
    price &&
    [
      m.energy_energy({ energy: price.energy }),
      price.power && m.power_power({ power: price.power }),
    ]
      .filter(Boolean)
      .join(" + ");
  return (
    <button
      type="button"
      aria-label={label}
      aria-description={cost && cost + " · " + benefit}
      disabled={disabled}
      onClick={onChoose}
    >
      {price && !behavior?.additionalXpCost ? (
        <>
          <RiftboundRulesText text={`:rb_energy_${price.energy}:`} />
          {price.power > 0 && (
            <RiftboundRulesText
              text={`+${price.power > 1 ? price.power : ""}:rb_rune_${domain ?? "rainbow"}:`}
            />
          )}
          {benefit}
        </>
      ) : (
        label
      )}
    </button>
  );
}
