import { m } from "../../i18n/messages";
import type { GameState, Prompt } from "@tcg/riftbound-engine";

const instructions: Record<Prompt["type"], () => string> = {
  playOrder: m.choose_the_order_in_which_to_play_the_cards,
  harmReplacement: m.choose_how_to_handle_the_pending_harmful_effect,
  damageReplacement: m.choose_how_to_handle_the_pending_damage,
  effectPayment: m.choose_whether_to_pay_for_this_effect,
  equipPayment: m.choose_whether_and_how_to_pay_the_equip_cost,
  replacementPayment: m.choose_whether_to_pay_for_the_replacement_effect,
  deathReplacement: m.choose_how_to_handle_the_pending_death,
  spellChoices: m.review_the_spell_s_targets_and_choices,
  triggerSubject: m.choose_a_card_for_the_triggered_ability,
  recycleOrder: m.choose_the_order_of_the_recycled_runes,
  payPower: m.choose_how_much_power_to_spend,
  payEnergy: m.choose_how_much_energy_to_spend,
  selectCards: m.choose_cards_for_the_pending_effect,
  inspectReplacement: m.review_the_inspected_card_and_choose_what_happens_to_it,
  inspectDeck: m.choose_cards_from_the_inspected_deck_and_order_the_remainder,
  targetSubset: m.choose_which_targets_to_keep,
  finalizePlay: m.complete_the_pending_card_s_choices_and_costs,
  choice: m.choose_an_effect_to_resolve,
  showdown: m.choose_a_location_for_the_showdown,
  token: m.choose_where_to_create_the_token,
  targets: m.choose_targets_for_the_triggered_ability,
  orderTriggers: m.choose_the_order_of_the_triggered_abilities,
  cards: m.choose_cards_for_the_pending_effect,
  splitDamage: m.choose_how_to_divide_the_damage_among_targets,
  damage: m.choose_the_order_in_which_units_receive_combat_damage,
};

const cardInstructions: Record<Extract<Prompt, { type: "cards" }>["reason"], () => string> = {
  attachmentCopy: m.choose_a_friendly_unit_to_copy,
  tokenReplacement: m.choose_a_replacement_for_the_token_or_skip_to_create,
  readyEntry: m.choose_entry_state,
  deathSacrifice: m.choose_a_unit_to_sacrifice_or_skip,
  hiddenOverflow: m.choose_excess_hidden_cards_to_put_in_your_trash,
  discard: m.choose_cards_from_your_hand_to_discard,
  predict: m.predict_top_card,
  spendBuff: m.pick_buffs_on_units,
  recycle: m.choose_cards_to_recycle,
  readyBySpendingBuff: m.choose_which_units_spend_a_buff_to_ready_themselves,
};

/** A single optional rune for the chooser, with no other outcome to explain. */
export function optionalExhaustedRune(prompt: Prompt | undefined): number | undefined {
  if (prompt?.type !== "choice" || prompt.options.length !== 2) return;
  if (!prompt.options.some((option) => !option.effects.length)) return;
  const index = prompt.options.findIndex(({ effects }) => {
    const [effect] = effects;
    return (
      effects.length === 1 &&
      effect?.type === "channel" &&
      effect.amount === 1 &&
      effect.exhausted &&
      !effect.player &&
      !effect.drawIfShort
    );
  });
  return index < 0 ? undefined : index;
}

export function humanDecisionDescription(state: GameState): string {
  const prompt = state.prompt;
  if (prompt?.type === "choice" && optionalExhaustedRune(prompt) !== undefined) {
    const heldHere =
      state.turnPlayer === prompt.player &&
      state.tasks[0] === "channel" &&
      state.battlefields.some(
        (field) =>
          field.id === state.resolution?.item.source.id && field.controller === prompt.player,
      );
    if (heldHere) return m.normal_channel_follows();
    return m.channel_an_extra_rune_it_enters_exhausted();
  }
  if (prompt?.type === "effectPayment" || prompt?.type === "replacementPayment") {
    const { energy, power, domains } = prompt.cost;
    const price = [
      energy && m.energy_energy({ energy }),
      power && m.power_value2_power({ power, value2: domains.join("/") }),
    ]
      .filter(Boolean)
      .join(m.and_separator());
    if (price) return m.pay_price_to_use_this_effect_or_decline({ price });
  }
  if (prompt?.type === "recycleOrder" && prompt.cards.length === 2) return m.rb_draw_earlier();
  if (state.prompt?.type === "cards") {
    if (
      state.prompt.reason === "tokenReplacement" &&
      state.prompt.tokenCardId &&
      state.prompt.options.every((id) => state.cards[id]?.zone === "board")
    )
      return m.choose_token_source();
    if (
      state.prompt.reason === "recycle" &&
      state.prompt.options.length === 1 &&
      state.players[state.prompt.player].trash.length === 1 &&
      state.players[state.prompt.player].trash[0] === state.prompt.options[0]
    )
      return m.recycle_from_trash();
    return cardInstructions[state.prompt.reason]();
  }
  if (state.prompt) return instructions[state.prompt.type]();
  if (state.phase === "mulligan") return m.keep_your_opening_hand_or_choose_cards_to_replace();
  if (state.chain.length) return m.you_have_priority_respond_or_pass_to_continue_the_chain();
  if (state.showdown) return m.you_have_priority_in_the_showdown_choose_an_action_or();
  return m.you_have_priority_choose_an_action_below_and_review_it();
}
