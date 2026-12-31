import { m } from "../../i18n/messages";
import {
  combatDamageContribution,
  units,
  type GameState,
  type CombatDamagePreview,
  type CombatDamagePlan,
} from "@tcg/riftbound-engine";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { priorityPassLabel, riftboundDecider } from "./practice";
import { isAssigningCombatDamage } from "./move-showdown-timing";

export function showdownView(state: GameState, viewerId: "p1" | "p2" = "p1") {
  const showdown = state.showdown;
  const local = riftboundDecider(state) === viewerId;
  const damage = state.prompt?.type === "damage";
  const ended = !showdown && state.events.at(-1)?.type === "showdownEnded";
  const latestEvents = state.events.slice(
    state.events.findLastIndex((event) => event.type === "showdown"),
  );
  const result = ended
    ? latestEvents.findLast((event) => event.type === "combatResult")
    : undefined;
  const fieldId = showdown?.location ?? (ended ? state.events.at(-1)?.location : undefined);
  const field = state.battlefields.find((field) => field.id === fieldId);
  const stage = state.winner
    ? "finished"
    : damage
      ? "damage"
      : showdown?.closed || result
        ? "result"
        : showdown
          ? "showdown"
          : "main";
  const title = state.winner
    ? m.game_finished_label()
    : damage
      ? local
        ? m.assign_damage()
        : m.opponent_assigns_damage()
      : state.prompt
        ? local
          ? m.your_choice()
          : m.opponent_is_choosing()
        : state.resolution
          ? m.resolving_effect()
          : result
            ? result.player
              ? result.player === viewerId
                ? m.combat_won()
                : m.combat_lost()
              : m.no_combat_winner()
            : state.chain.length
              ? local
                ? m.your_response()
                : m.opponent_can_respond()
              : showdown?.closed
                ? m.resolving_combat()
                : showdown
                  ? local
                    ? m.your_action()
                    : m.opponent_has_focus_label()
                  : local
                    ? m.your_turn()
                    : m.opponent_s_turn_label();
  const hint = damage
    ? local
      ? m.select_a_unit_to_prioritize_it()
      : m.damage_is_dealt_after_both_assignments()
    : state.prompt
      ? m.complete_the_required_choice()
      : result
        ? field?.controller
          ? m.value1_this_battlefield({
              value1: field.controller === viewerId ? m.you_control() : m.opponent_controls(),
            })
          : m.this_battlefield_is_uncontrolled()
        : state.chain.length
          ? local
            ? m.play_a_reaction_or_pass()
            : m.you_can_still_inspect_the_board()
          : showdown?.closed
            ? m.resolve_pending_effects_before_control()
            : showdown
              ? local
                ? m.play_an_action_or_reaction_or_pass()
                : m.you_can_still_inspect_the_board()
              : "";
  const consequence =
    damage || state.prompt || state.resolution
      ? ""
      : state.chain.length
        ? state.passes === 1
          ? m.the_next_effect_will_resolve()
          : m.opponent_can_respond_next()
        : showdown
          ? showdown.passes === 1
            ? m.ends_this_action_window()
            : m.opponent_gets_focus()
          : "";
  const pendingDamage = showdown?.combat && (!showdown.closed || isAssigningCombatDamage(state));
  const yours = pendingDamage ? units(state, viewerId, showdown.location) : [];
  const theirs = pendingDamage
    ? units(state, viewerId === "p1" ? "p2" : "p1", showdown.location)
    : [];
  const total = (side: typeof yours) =>
    yours.length && theirs.length
      ? side.reduce((sum, card) => sum + combatDamageContribution(state, card), 0)
      : undefined;
  return {
    stage,
    title,
    hint,
    passLabel: priorityPassLabel(state),
    consequence,
    local,
    field: field ? getGameplayCard(field.cardId).name : undefined,
    focus: showdown && !showdown.closed ? showdown.focus : undefined,
    priority: !state.prompt && !state.resolution ? state.priority : undefined,
    yours: total(yours),
    theirs: total(theirs),
  };
}

export interface DamageBadge {
  unitLabel?: string;
  priority?: number;
  amount?: number;
  dealt?: number;
  text: string;
  detail: string;
  lethal: boolean;
  defeat?: "yes" | "no" | "uncertain";
}

/** Prefer the smallest visible outcome change, then preserve the other priorities. */
export function changeDamageOutcome(
  plans: CombatDamagePlan[],
  current: CombatDamagePreview,
  order: string[],
  id: string,
) {
  if (!order.includes(id) || current.status === "invalid") return undefined;
  const alternativesByOrder = plans.filter((plan) =>
    plan.order.some((card, index) => card !== order[index]),
  );
  const ready = alternativesByOrder.filter((plan) => plan.preview.status === "ready");
  const pending = alternativesByOrder.filter(
    (plan) => plan.preview.status === "choice" && plan.preview.unit === id,
  );
  const distance = (plan: CombatDamagePlan) =>
    plan.order.reduce((sum, card, index) => sum + Math.abs(order.indexOf(card) - index), 0);
  const nearest = (options: CombatDamagePlan[]) =>
    options.sort((a, b) => distance(a) - distance(b))[0];
  if (current.status === "choice")
    return (
      nearest(ready) ??
      nearest(pending) ??
      nearest(alternativesByOrder.filter((plan) => plan.order.indexOf(id) !== order.indexOf(id)))
    );

  const before = current.entries.find((entry) => entry.id === id);
  if (!before) return undefined;
  const flips = ready.filter(
    (plan) =>
      plan.preview.status === "ready" &&
      plan.preview.entries.find((entry) => entry.id === id)?.defeat !== before.defeat,
  );
  const alternatives = flips.length
    ? flips
    : ready.filter(
        (plan) =>
          plan.preview.status === "ready" &&
          plan.preview.entries.some(
            (entry) =>
              entry.id === id && (entry.damage !== before.damage || entry.input !== before.input),
          ),
      );
  const score = (plan: CombatDamagePlan) =>
    plan.preview.status !== "ready"
      ? Infinity
      : plan.preview.entries.reduce(
          (sum, entry) =>
            sum +
            (entry.id !== id &&
            current.entries.find((other) => other.id === entry.id)?.defeat !== entry.defeat
              ? 1000
              : 0),
          0,
        ) + distance(plan);
  return alternatives.sort((a, b) => score(a) - score(b))[0] ?? nearest(pending);
}
export function damageBadges(
  order: string[],
  preview: CombatDamagePreview,
  labels?: ReadonlyMap<string, string>,
): ReadonlyMap<string, DamageBadge> {
  return new Map(
    order.map((id, index) => {
      const entry =
        preview.status === "ready" ? preview.entries.find((entry) => entry.id === id) : undefined;
      return [
        id,
        {
          unitLabel: labels?.get(id),
          priority: index + 1,
          amount: entry?.input,
          dealt: entry?.damage,
          text: entry ? m.input_assigned({ input: entry.input }) : m.choice_pending(),
          detail: entry
            ? entry.damage !== entry.input
              ? m.damage_after_effects({ damage: entry.damage })
              : entry.lethal
                ? m.lethal_damage()
                : m.below_lethal()
            : m.replacement_order_needed(),
          lethal: entry?.lethal ?? false,
          defeat: entry?.defeat,
        },
      ];
    }),
  );
}
