import { m } from "../../i18n/messages";
import type { GameState, PlayerId } from "@tcg/riftbound-engine";
import { getGameplayCardName } from "@tcg/riftbound-cards/gameplay";
import { humanDecisionDescription } from "./human-decision";

export const RIFTBOUND_CORE_RULES =
  "https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf";
export type MoveTiming = { count: number; submitted?: boolean };
export type TimingPhase =
  | "move"
  | "opening"
  | "showdown"
  | "damage"
  | "resolution"
  | "complete"
  | "main";
export interface MoveShowdownTiming {
  phase: TimingPhase;
  step: string;
  label: string;
  window: "preview" | "choice" | "reaction" | "focus" | "automatic";
  actor?: PlayerId;
  focus?: PlayerId;
  priority?: PlayerId;
  detail: string;
  allowed: string;
  next: string;
  afterChain?: string;
  rule: string;
  page: number;
  combat?: boolean;
  source?: string;
  shortPassLabel?: string;
}

export function isAssigningCombatDamage(state: GameState): boolean {
  return (
    state.prompt?.type === "damage" ||
    (state.prompt?.type === "damageReplacement" &&
      !!state.showdown?.closed &&
      !state.resolution &&
      state.suspendedAction?.action.type === "assignDamage")
  );
}

/** Describe observable engine boundaries, not animation progress or invented response windows.
 * Core 144 / 448: a move is atomic. 337–348: choices, Priority and Focus differ.
 * Core 466–468: opening triggers, damage, then cleanup/result/control effects. */
export function moveShowdownTiming(
  state: GameState,
  move?: MoveTiming,
  viewerId: PlayerId = "p1",
): MoveShowdownTiming | undefined {
  const owner = (id: PlayerId) => (id === viewerId ? m.you() : m.opponent());
  const nextOwner = (id: PlayerId) => (id === viewerId ? m.opponent() : m.you());
  if (move)
    return {
      phase: "move",
      step: m.before_showdown_standard_move(),
      label: move.submitted ? m.move_submitted() : m.prepare_move(),
      window: move.submitted ? "automatic" : "preview",
      actor: move.submitted ? undefined : viewerId,
      detail: move.submitted
        ? m.waiting_for_the_confirmed_group_move()
        : m.count_units_are_in_a_local_preview_no_move_or({ count: move.count }),
      allowed: move.submitted
        ? m.wait_for_the_move_to_complete()
        : m.add_units_drag_units_back_or_cancel_the_preview(),
      next: m.confirm_moves_and_exhausts_the_group_simultaneously_the_move_itself(),
      rule: "144.3, 448.3, 455",
      page: 19,
    };
  if (state.phase === "mulligan" || state.winner) return;
  const showdown = state.showdown;
  const prompt = state.prompt;
  const pendingField = state.battlefields.some((field) => field.contested);
  const ended = !showdown && state.events.at(-1)?.type === "showdownEnded";
  if (!showdown && !pendingField && !state.chain.length && !state.resolution && !ended) return;
  const damage = isAssigningCombatDamage(state);
  const phase: TimingPhase = damage
    ? "damage"
    : showdown?.closed
      ? "resolution"
      : showdown
        ? "showdown"
        : pendingField
          ? "opening"
          : ended
            ? "complete"
            : "main";
  const task = state.tasks[0];
  const step =
    phase === "damage"
      ? m.combat_step_2_damage()
      : phase === "resolution"
        ? !showdown?.combat
          ? m.non_combat_showdown_control()
          : task === "combatEnd"
            ? m.combat_step_3_control_and_conquer_effects()
            : task === "combatControl"
              ? m.combat_step_3_result_and_win_effects()
              : m.combat_step_3_cleanup_and_damage_effects()
        : phase === "showdown"
          ? showdown?.combat
            ? m.combat_step_1_showdown()
            : m.non_combat_showdown()
          : phase === "opening"
            ? m.before_showdown_pending_effects()
            : phase === "complete"
              ? m.showdown_complete()
              : state.prompt
                ? m.effect_choice()
                : state.resolution
                  ? m.resolve_effect()
                  : m.reaction_window();
  const nextTask =
    task === "combatResult"
      ? m.determine_the_combat_result_after_pending_effects_finish()
      : task === "combatControl"
        ? m.establish_control_after_pending_effects_finish()
        : task === "combatEnd"
          ? m.end_combat_after_conquer_effects_finish_combat_duration_effects_then()
          : phase === "opening"
            ? m.open_the_staged_showdown_after_pending_effects_finish_if_the()
            : m.finish_the_current_choices_and_effects_before_continuing();
  const common = {
    phase,
    step,
    combat: showdown?.combat,
    focus: showdown && !showdown.closed ? showdown.focus : undefined,
  };
  if (prompt) {
    const label =
      prompt.type === "orderTriggers"
        ? m.order_triggers()
        : prompt.type === "targets"
          ? m.trigger_choices()
          : prompt.type === "triggerSubject"
            ? m.trigger_subject()
            : prompt.type === "damage"
              ? prompt.player === showdown?.attacker
                ? m.attacker_assigns()
                : m.defender_assigns()
              : prompt.type === "damageReplacement"
                ? m.damage_replacement()
                : prompt.type === "deathReplacement"
                  ? m.death_replacement()
                  : prompt.type === "finalizePlay" || prompt.type === "spellChoices"
                    ? m.finalize_card()
                    : prompt.type === "showdown"
                      ? m.choose_battlefield()
                      : m.effect_choice();
    const orderedSource =
      prompt.type === "orderTriggers"
        ? state.triggers.find((trigger) => prompt.ids.includes(trigger.id))?.source
        : undefined;
    const source = orderedSource
      ? getGameplayCardName(orderedSource.cardId)
      : prompt.type === "targets"
        ? getGameplayCardName(prompt.trigger.source.cardId)
        : state.resolution
          ? getGameplayCardName(state.resolution.item.source.cardId)
          : undefined;
    return {
      ...common,
      label,
      window: "choice",
      actor: prompt.player,
      source,
      detail:
        prompt.type === "orderTriggers"
          ? m.order_value1_pending_triggered_abilities_before_they_are_finalized({
              value1: prompt.ids.length,
            })
          : humanDecisionDescription(state),
      allowed: m.complete_the_required_choice_and_any_required_payment_this_is(),
      next: damage ? m.the_attacker_assigns_first_then_the_defender_damage_is_dealt() : nextTask,
      rule: damage ? "467.2–467.3" : "332–337, 466.2",
      page: damage ? 101 : 43,
    };
  }
  if (state.resolution)
    return {
      ...common,
      label: m.resolve_effect(),
      window: "automatic",
      source: getGameplayCardName(state.resolution.item.source.cardId),
      detail: m.the_current_effect_is_resolving(),
      allowed: m.no_responses_during_an_effect_s_resolution(),
      next: nextTask,
      rule: "340.1",
      page: 44,
    };
  if (state.chain.length) {
    const top = state.chain.at(-1)!;
    const source = getGameplayCardName(top.source.cardId);
    return {
      ...common,
      label: m.reaction_window(),
      window: "reaction",
      shortPassLabel: state.passes === 1 ? m.pass_to_resolve() : undefined,
      actor: state.priority,
      priority: state.priority,
      source,
      detail: m.value1_finalized_value2_on_the_chain_the_state_is_closed({
        value1: state.chain.length,
        value2: state.chain.length === 1 ? "item" : "items",
      }),
      allowed: m.only_legally_timed_reactions_or_effects_with_a_specific_timing(),
      next:
        state.passes === 1
          ? m.passing_resolves_source_the_top_item_it_does_not_resolve({ source })
          : m.passing_gives_value1_priority_both_players_must_pass_in_sequence({
              value1: nextOwner(state.priority),
            }),
      afterChain:
        showdown && !showdown.closed
          ? state.chainOrigin === "action"
            ? m.when_this_chain_empties_focus_passes_to_value1({
                value1: nextOwner(showdown.focus),
              })
            : m.when_this_trigger_chain_empties_value1_value2_focus({
                value1: owner(showdown.focus),
                value2: showdown.focus === viewerId ? m.retain_focus() : m.retains_focus(),
              })
          : nextTask,
      rule: "337–340, 346",
      page: 43,
    };
  }
  if (showdown && !showdown.closed)
    return {
      ...common,
      label: m.showdown(),
      window: "focus",
      shortPassLabel: showdown.passes === 1 ? m.pass_close_showdown() : undefined,
      actor: showdown.focus,
      priority: state.priority,
      detail: m.open_state_passes_of_2_consecutive_focus_passes({ passes: showdown.passes }),
      allowed: m.the_focus_holder_can_play_legally_timed_actions_or_reactions(),
      next:
        showdown.passes === 1
          ? showdown.combat
            ? m.passing_closes_the_showdown_if_both_sides_remain_proceed_to()
            : m.passing_closes_the_showdown_and_proceeds_to_control_there_is()
          : m.passing_gives_value1_focus({ value1: nextOwner(showdown.focus) }),
      rule: "144.1, 345–348, 466",
      page: 44,
    };
  if (ended)
    return {
      ...common,
      label: m.showdown_complete(),
      window: "automatic",
      detail: m.the_showdown_has_ended(),
      allowed: m.normal_main_phase_timing_resumes_when_outstanding_effects_finish(),
      next: m.continue_the_turn(),
      rule: "348, 468.7",
      page: 104,
    };
  return {
    ...common,
    label: phase === "resolution" ? m.combat_resolution() : m.pending_effects(),
    window: "automatic",
    detail: m.complete_outstanding_game_tasks_before_the_next_response_window(),
    allowed: m.no_action_window_is_open_at_this_task_boundary(),
    next: nextTask,
    rule: "332–337, 468",
    page: 103,
  };
}
