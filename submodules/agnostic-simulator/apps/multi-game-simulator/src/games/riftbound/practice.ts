import { choiceLabel } from "./choice-label";
import { matchCardName } from "./match-card-text";
import { m } from "../../i18n/messages";
import {
  createGame,
  decideRiftboundExpert,
  suggestedActions,
  type Action,
  type DeckList,
  type GameState,
  type PlayerId,
} from "@tcg/riftbound-engine";

/** The constructed starter-mechanics list exercised by the engine's headless duels. */
export const RIFTBOUND_DEMO_DECK: DeckList = {
  legend: "ogs-023-024",
  champion: "ogs-007-024",
  main: [
    "ogn-210-298",
    "ogn-215-298",
    "ogn-219-298",
    "ogn-216-298",
    "ogn-211-298",
    "ogn-229-298",
    "ogn-136-298",
    "ogn-137-298",
    "ogn-142-298",
    "ogn-134-298",
    "ogn-138-298",
    "ogn-154-298",
    "ogn-233-298",
  ].flatMap((id) => Array<string>(3).fill(id)),
  runes: [...Array<string>(6).fill("ogn-126-298"), ...Array<string>(6).fill("ogn-214-298")],
  battlefields: ["ogn-294-298", "ogn-295-298", "ogn-297-298"],
};

export function createRiftboundDemo(seed: number): GameState {
  return createGame({
    players: [RIFTBOUND_DEMO_DECK, RIFTBOUND_DEMO_DECK],
    seed,
    firstPlayer: "p1",
  });
}

export function riftboundDecider(state: GameState): PlayerId {
  return state.prompt?.player ?? state.priority;
}

/** The engine orders and validates suggestions without inspecting opposing secrets. */
export function decideRiftboundBot(state: GameState): Action {
  const action = suggestedActions(state, riftboundDecider(state)).next().value;
  if (!action)
    throw new Error("The practice opponent has no legal action. Please restart the demo.");
  return action;
}

/** Local practice oracle. The player projection still hides the opponent's cards. */
export function decideRiftboundExpertBot(state: GameState): Action | readonly Action[] {
  const decision = decideRiftboundExpert(state, { reviewSafety: true });
  const paidIndex = decision.paymentPlan?.findIndex((step) => step.action.type !== "rune") ?? -1;
  const paid = decision.paymentPlan?.[paidIndex]?.action;
  if (paidIndex > 0 && (paid?.type === "play" || paid?.type === "activate")) {
    return (decision.paymentPlan ?? []).slice(0, paidIndex + 1).map((step) => step.action);
  }
  return decision.action;
}

/** Chain targets use the printed source, including spells that have left hand. */
export function riftboundChainLabel(state: GameState, id: string): string | undefined {
  const item = state.chain.find((item) => item.id === id);
  if (!item) return;
  const source = matchCardName(item.source.cardId);
  return item.spell ? source : m.source_ability({ source });
}

export function riftboundActionLabel(
  state: GameState,
  action: Action,
  viewerId: PlayerId = "p1",
): string {
  const name = (id: string): string => {
    const card = state.cards[id];
    if (card) return matchCardName(card.cardId);
    const chain = riftboundChainLabel(state, id);
    if (chain) return chain;
    const field = state.battlefields.find((field) => field.id === id);
    if (field)
      return `${matchCardName(field.cardId)} (Battlefield ${state.battlefields.indexOf(field) + 1})`;
    if (id === `${viewerId}:base`) return m.your_base_location();
    if (id === (viewerId === "p1" ? "p2:base" : "p1:base")) return m.opponent_base_location();
    if (id === "battlefield:0" || id === "battlefield:1")
      return matchCardName(state.battlefields[id === "battlefield:0" ? 0 : 1].cardId);
    return id;
  };
  const list = (ids: readonly string[]) => ids.map(name).join(", ");
  switch (action.type) {
    case "manualCorrection":
      return m.board_correction_value1({ value1: action.command.kind });
    case "mulligan":
      return action.cards.length
        ? m.replace_value1({ value1: list(action.cards) })
        : m.keep_opening_hand();
    case "rune":
      return m.value1_gain_value2({
        value1: name(action.card),
        value2: action.mode === "energy" ? m.one_energy() : m.power_recycle_rune(),
      });
    case "move":
      return m.move_value1_to_value2({
        value1: list(action.cards),
        value2: name(action.destination),
      });
    case "pass":
      return priorityPassLabel(state);
    case "setPriority":
      return action.mode
        ? m.priority_value1({ value1: action.mode === "auto" ? m.auto() : m.full_control() })
        : action.holdNext !== undefined
          ? action.holdNext
            ? m.hold_next_window()
            : m.release_priority_hold()
          : m.change_resource_only_passing();
    case "endTurn":
      return m.end_turn();
    case "concede":
      return m.concede();
    case "cancelPlay":
      return m.cancel_play();
    case "chooseOption":
      return state.prompt?.type === "choice"
        ? choiceLabel(state.prompt.options[action.option].label)
        : m.choose_option_value1({ value1: action.option + 1 });
    case "chooseLocation":
      return m.choose_value1({ value1: name(action.location) });
    case "chooseCards":
      return action.cards.length
        ? m.choose_value1({ value1: list(action.cards) })
        : m.choose_no_cards();
    case "assignDamage":
      return m.assign_damage_in_order_value1({ value1: list(action.order) });
    case "assignSplitDamage":
      return m.deal_damage_value1({
        value1: Object.entries(action.allocations)
          .map(([id, amount]) => m.amount_to_value2({ amount, value2: name(id) }))
          .join(", "),
      });
    case "payEffect":
    case "payEquip":
    case "payDeathReplacement":
      return action.pay ? m.pay_the_optional_cost() : m.decline_the_optional_cost();
    case "payPower":
      return m.pay_amount_power({ amount: action.amount });
    case "payEnergy":
      return m.pay_amount_energy({ amount: action.amount });
    case "keepChoices":
      return m.keep_current_choices();
    case "remakeChoices":
      return m.change_targets_value1({ value1: list(action.targets.flat()) || m.none() });
    case "chooseTargets":
      return `${action.payCost === false ? m.decline_ability() : m.choose_targets()}${action.targets.flat().length ? `: ${list(action.targets.flat())}` : ""}`;
    case "chooseTargetSubset":
      return m.keep_targets_value1({ value1: list(action.targets.flat()) || m.none() });
    case "chooseHarmReplacement": {
      const option =
        state.prompt?.type === "harmReplacement"
          ? state.prompt.options.find((entry) => entry.id === action.replacement)
          : undefined;
      return option
        ? m.apply_replacement_from_value1({ value1: name(option.source) })
        : m.apply_harmful_effect_replacement();
    }
    case "chooseDamageReplacement":
      return m.apply_damage_replacement();
    case "chooseDeathReplacement":
      return m.apply_death_replacement_to_value1({ value1: name(action.unit) });
    case "inspectReplacement":
      return `${action.decision === "keep" ? m.keep() : action.decision === "play" ? m.play() : m.banish()} ${name(action.card)}`;
    case "orderTriggers":
      return m.resolve_abilities_in_the_suggested_order();
    case "hide":
      return m.hide_value1_at_value2({ value1: name(action.card), value2: name(action.location) });
    case "play":
    case "activate": {
      const targets = action.targets?.flat() ?? [];
      return `${action.type === "play" ? m.play() : m.activate()} ${name(action.card)}${action.type === "play" && action.location ? m.play_at_location({ location: name(action.location) }) : ""}${targets.length ? ` → ${list(targets)}` : ""}${action.type === "play" && action.accelerate ? m.accelerated_play() : ""}`;
    }
  }
}

export function priorityPassLabel(state: GameState): string {
  const top = state.chain.at(-1);
  if (top) {
    return state.passes === 1
      ? m.pass_resolve_source({ source: riftboundChainLabel(state, top.id)! })
      : m.pass_priority();
  }
  if (state.showdown)
    return state.showdown.passes === 1 ? m.pass_close_showdown_action() : m.pass_focus();
  return m.end_turn();
}
