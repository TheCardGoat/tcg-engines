import { pileOrigin, RiftboundPileReveal } from "./RiftboundPileReveal";
import { PhoneWidth } from "./RiftboundDecisionTray";
import { matchCardName, matchRulesText } from "./match-card-text";
import { m } from "../../i18n/messages";
import { smallNumberChoices } from "@tcg/simulator-ui/components/BoundedNumberControl";
import {
  DecisionOptions,
  DecisionOrder,
  DecisionSplit,
} from "@tcg/simulator-ui/components/DecisionControls";
import { useContext, useMemo } from "react";
import {
  ArrowLeft,
  Archive,
  Ban,
  CornerUpLeft,
  Layers,
  MapPin,
  Play,
  Shield,
  Zap,
} from "lucide-react";
import {
  CardGrid,
  SimulatorEntityVisualProvider,
  InteractionResolutionPrompt,
} from "@tcg/simulator-ui";
import type {
  EngineInteractionView,
  InteractionInput,
  InteractionSubmissionValue,
} from "@tcg/protocol";
import {
  activatedAbilities,
  applyAction,
  planRunePayment,
  type Action,
  type GameState,
} from "@tcg/riftbound-engine";
import { getGameplayCard, gameplayCardsById } from "@tcg/riftbound-cards/gameplay";
import { hasCardKind } from "@tcg/riftbound-types";
import {
  RiftboundPromptEditor,
  RiftboundTargetChoices,
  recyclesInspectedRemainder,
  playsInspectedCard,
} from "./RiftboundPromptEditor";
import { RiftboundCardFace, RiftboundEntityVisual } from "./RiftboundCardFace";
import { RiftboundRulesText } from "./RiftboundRulesText";
import { riftboundDecisionEntities } from "./RiftboundActionSummary";
import { riftboundActionLabel, riftboundDecider } from "./practice";
import { optionalExhaustedRune } from "./human-decision";
import { promptUsesDirectSelection } from "./interaction-inventory";

/** Complete native variants stay distinct: modes, alternate costs and payment order are decisions. */
export function actionChoiceLabel(state: GameState, action: Action): string {
  const name = (id: string) => (state.cards[id] ? matchCardName(state.cards[id]!.cardId) : id);
  if (action.type === "chooseTargetSubset") {
    if (!action.targets.flat().length) return m.continue_without_targets();
    const candidates =
      state.prompt?.type === "targetSubset" ? state.prompt.targets : action.targets;
    const targetName = (id: string, group: number) => {
      const title = name(id);
      const copies = candidates[group]?.filter((candidate) => name(candidate) === title) ?? [];
      if (copies.length < 2) return title;
      const location = state.cards[id]?.location;
      const field = state.battlefields.find((entry) => entry.id === location);
      const place = field
        ? matchCardName(field.cardId)
        : location === "p1:base" || location === "p2:base"
          ? location === `${state.prompt?.player}:base`
            ? m.your_base()
            : m.opponent_base()
          : undefined;
      return [title, place, `copy ${copies.indexOf(id) + 1}`].filter(Boolean).join(" · ");
    };
    return action.targets
      .flatMap((group, index) =>
        group.length
          ? [
              m.keep_value1value2({
                value1: group.map((id) => targetName(id, index)).join(", "),
                value2: action.targets.length > 1 ? ` for target group ${index + 1}` : "",
              }),
            ]
          : [],
      )
      .join(" · ");
  }
  const prompt = state.prompt;
  if (action.type === "chooseOption" && prompt?.type === "choice") {
    const bonus = optionalExhaustedRune(prompt);
    if (bonus !== undefined)
      return action.option === bonus ? m.channel_bonus_exhausted() : m.choice_decline();
    const choice = prompt.options[action.option];
    if (
      choice?.label === "Decline" &&
      !choice.effects.length &&
      prompt.options.length === 2 &&
      prompt.options.some((o) => o.effects.length === 1 && o.effects[0]?.type === "channel")
    )
      return m.skip_channeling();
  }
  if (action.type === "rune")
    return action.mode === "energy" ? m.gain_1_energy() : m.recycle_for_power();
  let paymentLabel: string | undefined;
  if (
    action.type === "payEffect" ||
    action.type === "payDeathReplacement" ||
    action.type === "payEquip"
  ) {
    if (!action.pay)
      return action.type === "payEquip" && prompt?.type === "equipPayment"
        ? m.leave_value1_unequipped({ value1: name(prompt.gear.id) })
        : action.type === "payDeathReplacement" && prompt?.type === "replacementPayment"
          ? m.skip_value1_replacement({ value1: name(prompt.source) })
          : m.decline_cost();
    const p = state.prompt;
    const cost =
      p?.type === "effectPayment" || p?.type === "replacementPayment"
        ? p.cost
        : p?.type === "equipPayment" && action.type === "payEquip" && action.pay
          ? p.options.find((option) => option.ability === action.ability)?.cost
          : undefined;
    if (cost) {
      const price = [
        cost.energy && m.energy_energy({ energy: cost.energy }),
        cost.power && [cost.power, ...cost.domains, m.power()].join(" "),
      ]
        .filter(Boolean)
        .join(" + ");
      if (p?.type === "equipPayment") {
        paymentLabel = m.equip_value1_to_value2value3({
          value1: name(p.gear.id),
          value2: name(p.unit.id),
          value3: price ? ` · Pay ${price}` : "",
        });
      } else paymentLabel = price ? m.pay_price({ price }) : m.use_ability();
    }
  }
  const buffCost =
    prompt?.type === "targets" &&
    prompt.trigger.ability.cardCosts?.length === 1 &&
    prompt.trigger.ability.cardCosts[0]?.type === "spendBuff";
  if (action.type === "chooseTargets" && action.payCost === false)
    return buffCost ? m.keep_buff() : m.skip_ability();
  if (action.type === "chooseHarmReplacement" && state.prompt?.type === "harmReplacement") {
    const option = state.prompt.options.find((entry) => entry.id === action.replacement);
    if (option) {
      const effect =
        option.kind === "replaceWithMight"
          ? m.change_might_by_amount({ amount: option.amount })
          : m.reduce_might_by_an_additional_value1({ value1: Math.abs(option.amount) });
      return `${effect} · ${name(option.source)}`;
    }
  }
  let fundingEffect: string | undefined;
  if (action.type === "activate" && (prompt?.type === "payEnergy" || prompt?.type === "payPower")) {
    const ability = activatedAbilities(state, state.cards[action.card]!).find(
      (option) => option.id === action.ability,
    )?.ability;
    const add = ability?.effects.length === 1 ? ability.effects[0] : undefined;
    if (
      add?.type === "add" &&
      add.power &&
      (add.amount === undefined || typeof add.amount === "number")
    ) {
      const restriction = add.spellsOnly
        ? " for spells"
        : add.gearOnly
          ? " for gear"
          : add.unitOrGearPlaysOnly
            ? " for unit or gear plays"
            : "";
      fundingEffect = m.add_value1_power_powerrestriction({
        value1: add.amount ?? 1,
        power: add.power,
        restriction,
      });
    }
  }
  const details: string[] = [];
  if (
    action.type === "activate" ||
    (action.type === "payEquip" &&
      action.pay &&
      state.prompt?.type === "equipPayment" &&
      state.prompt.options.length > 1)
  )
    details.push(
      fundingEffect ??
        m.ability_value1({
          value1: typeof action.ability === "number" ? action.ability + 1 : action.ability,
        }),
    );
  if ("modes" in action && action.modes?.length)
    details.push(m.mode_value1({ value1: action.modes.map((i) => i + 1).join(" + ") }));
  if ("repeat" in action && action.repeat?.length)
    details.push(m.repeat_value1({ value1: action.repeat.map((i) => i + 1).join(" + ") }));
  if ("costs" in action)
    action.costs?.forEach((ids, index) => {
      const cost =
        action.type === "chooseTargets" && state.prompt?.type === "targets"
          ? state.prompt.trigger.ability.cardCosts?.[index]
          : undefined;
      details.push(
        cost?.type === "spendBuff"
          ? m.spend_a_buff_from_value1({ value1: ids.map(name).join(", ") })
          : m.spend_value1({ value1: ids.map(name).join(", ") || "no cards" }),
      );
    });
  if ("costOrder" in action && action.costOrder)
    details.push(
      m.pay_in_order_value1({
        value1: action.costOrder
          .map((step) => (typeof step === "number" ? `card cost ${step + 1}` : step))
          .join(" → "),
      }),
    );
  if ("destinations" in action && action.destinations?.length)
    details.push(m.to_value1({ value1: action.destinations.join(", ") }));
  if ("power" in action && action.power)
    details.push(m.power_value1({ value1: action.power.join(", ") || "none" }));
  if ("energyPayment" in action && action.energyPayment)
    details.push(
      m.energy_value1({
        value1: Object.entries(action.energyPayment)
          .map(([pool, n]) => `${n} ${pool}`)
          .join(", "),
      }),
    );
  if (action.type === "play") {
    if (action.alternateCost) details.push(m.alternate_cost());
    if (action.payAdditional) details.push(m.additional_cost());
    if (action.additionalPower !== undefined)
      details.push(m.additionalpower_additional_power({ additionalPower: action.additionalPower }));
    if (action.chosenTag) details.push(action.chosenTag);
    if (action.showOff?.length)
      details.push(m.show_off_value1({ value1: action.showOff.flat().map(name).join(", ") }));
    if (action.discountPower !== undefined)
      details.push(m.discountpower_power_discount({ discountPower: action.discountPower }));
    if (action.optionalCostPower?.length)
      details.push(m.optional_discounts_value1({ value1: action.optionalCostPower.join(", ") }));
    if (action.playDiscounts?.length)
      details.push(m.discount_value1({ value1: action.playDiscounts.map(name).join(", ") }));
    if (action.playDiscountPayments)
      details.push(
        m.exhaust_value1({
          value1: Object.values(action.playDiscountPayments).flat().map(name).join(", "),
        }),
      );
    if (action.waivedCosts?.length)
      details.push(
        m.waive_costs_value1({ value1: action.waivedCosts.map((i) => i + 1).join(", ") }),
      );
    if (action.allowance) details.push(m.permission_allowance({ allowance: action.allowance }));
    if (action.trashOption !== undefined)
      details.push(m.trash_option_value1({ value1: action.trashOption + 1 }));
    if (action.dragonRoost)
      details.push(m.dragon_roost_value1({ value1: [action.dragonRoost].flat().join(", ") }));
  }
  if (action.type === "hide" && action.payment)
    details.push(m.pay_payment({ payment: action.payment }));
  if (action.type === "chooseCards" && action.order?.length)
    details.push(m.then_value1({ value1: action.order.map(name).join(" → ") }));
  if (action.type === "chooseDeathReplacement" && state.prompt?.type === "deathReplacement") {
    const option = state.prompt.options.find((entry) => entry.id === action.replacement);
    if (option) {
      const source = name(option.source);
      const copies = state.prompt.options.filter(
        (entry) =>
          entry.unit === option.unit && entry.kind === option.kind && name(entry.source) === source,
      );
      const copy = copies.length > 1 ? ` · copy ${copies.indexOf(option) + 1}` : "";
      const unit = name(option.unit);
      if (option.kind === "banish") return m.banish_unit_instead_sourcecopy({ unit, source, copy });
      const recall = m.return_unit_exhausted_to_base({ unit });
      if (option.kind === "sacrificeSelf" || option.sacrifice)
        return m.sacrifice_value1copy_recall({
          value1: name(option.sacrifice ?? option.source),
          copy,
          recall,
        });
      if (option.kind === "sacrificeUnitRecall") return m.sacrifice_a_unit_recall({ recall });
      if (option.kind === "buffRecall")
        return m.spend_a_buff_and_exhaust_sourcecopy_recall({ source, copy, recall });
      return `${recall} · ${source}${copy}`;
    }
  }
  if (action.type === "chooseDamageReplacement") {
    const p = state.prompt;
    if (
      p?.type === "damageReplacement" ||
      p?.type === "harmReplacement" ||
      p?.type === "deathReplacement"
    ) {
      const option = p.options.find((o) => o.id === action.replacement);
      if (option && "source" in option && option.source)
        details.push(name(typeof option.source === "string" ? option.source : option.source.id));
    }
  }
  if (action.type === "chooseTargets" && !action.targets.flat().length) {
    if (buffCost && prompt?.type === "targets" && details.length) {
      const effects = prompt.trigger.ability.effects;
      const draw = effects.length === 1 && effects[0]?.type === "draw" ? effects[0] : undefined;
      if (draw && typeof draw.amount === "number" && !draw.player)
        details.push(m.draw_amount({ amount: draw.amount }));
      if (
        effects.length === 2 &&
        effects.some((e) => e.type === "buff" && e.to === "self") &&
        effects.some((e) => e.type === "ready" && e.to === "self")
      )
        details.push(
          m.buff_and_ready_value1({ value1: matchCardName(prompt.trigger.source.cardId) }),
        );
    }
    return details.length ? details.join(" → ") : m.use_ability();
  }
  return [
    paymentLabel ?? riftboundActionLabel(state, action, riftboundDecider(state)),
    ...details,
  ].join(" · ");
}

export function RiftboundActionOptions({
  state,
  actions,
  more,
  onMore,
  onChoose,
}: {
  state: GameState;
  actions: Action[];
  more: boolean;
  onMore: () => void;
  onChoose: (action: Action) => void;
}) {
  const viewerId = riftboundDecider(state);
  // A short bounded probe can rule out an unfundable optional cost. An
  // inconclusive result stays selectable for the full payment planner.
  const unfundable = useMemo(() => {
    const reasons = new Map<Action, string>();
    if (state.prompt?.type === "finalizePlay") {
      for (const action of actions) {
        if (action.type !== "play") continue;
        const plan = planRunePayment(
          state,
          state.prompt.player,
          action,
          actions.length === 1 ? 32 : 2,
        );
        if (plan.status === "unavailable") reasons.set(action, plan.reason);
      }
    }
    return reasons;
  }, [state, actions]);
  const entities = useMemo(() => riftboundDecisionEntities(state, viewerId), [state, viewerId]);
  if (state.prompt?.type === "inspectReplacement")
    return <InspectedCardChoices state={state} actions={actions} onChoose={onChoose} />;
  // All legal payCost:false target variants skip the same waiting trigger.
  const skip = actions.find((a) => a.type === "chooseTargets" && a.payCost === false);
  const sorted = actions.toSorted(
    (a, b) => Number("pay" in a && !a.pay) - Number("pay" in b && !b.pay),
  );
  const options = skip
    ? [...actions.filter((a) => a.type !== "chooseTargets" || a.payCost !== false), skip]
    : sorted;
  const presentation = (action: Action) => {
    const p = state.prompt;
    if (
      action.type === "play" &&
      p?.type === "finalizePlay" &&
      action.card === p.pending.original.id &&
      action.location === `${viewerId}:base` &&
      !action.modes?.length &&
      !action.targets?.flat().length &&
      !action.costs?.flat().length &&
      actionChoiceLabel(state, action) ===
        m.play_value1_at_your_basevalue2({
          value1: matchCardName(p.pending.original.cardId),
          value2: action.accelerate ? m.accelerated_play() : "",
        })
    ) {
      if (getGameplayCard(p.pending.original.cardId).kind === "spell")
        return { label: m.play_card(), icon: <Play size={17} /> };
      return {
        label: action.accelerate ? m.accelerate() : m.play_at_base(),
        icon: action.accelerate ? <Zap size={17} /> : <Shield size={17} />,
      };
    }
    if (action.type === "payEquip" && p?.type === "equipPayment") {
      const gear = entities.get(p.gear.id);
      const full = actionChoiceLabel(state, action);
      const lead = gear && m.equip_title({ title: gear.title });
      if (gear && lead && action.pay && full.startsWith(lead))
        return {
          visual: <RiftboundCardFace entity={gear} as="div" fill fullImageChrome="edge-to-edge" />,
          label: lead.trim(),
          detail: full.slice(lead.length),
          accessibleLabel: full,
        };
    }
    if (action.type === "chooseLocation") return { icon: <MapPin size={18} /> };
    if (action.type === "chooseOption" && p?.type === "choice")
      return p.options[action.option]?.effects.length
        ? { icon: <Layers size={18} /> }
        : { icon: <CornerUpLeft size={16} />, subdued: true };
    if (action.type === "payEffect" || action.type === "payDeathReplacement")
      return { icon: action.pay ? <Zap size={17} /> : <CornerUpLeft size={15} /> };
    if (action.type === "chooseDeathReplacement" && p?.type === "deathReplacement") {
      const entry = p.options.find((o) => o.id === action.replacement);
      if (entry) {
        const card = entities.get(entry.sacrifice ?? entry.source);
        if (card) {
          const full = actionChoiceLabel(state, action);
          const boundary = full.lastIndexOf(" · ");
          return {
            visual: (
              <RiftboundCardFace entity={card} as="div" fill fullImageChrome="edge-to-edge" />
            ),
            ...(boundary >= 0 && {
              label: full.slice(0, boundary),
              detail: full.slice(boundary + 3),
              accessibleLabel: full,
            }),
          };
        }
      }
    }
    if (action.type === "chooseHarmReplacement" && p?.type === "harmReplacement") {
      const entry = p.options.find((option) => option.id === action.replacement);
      const source = entry && entities.get(entry.source);
      if (entry && source)
        return {
          visual: <RiftboundCardFace entity={source} as="div" fill />,
          label: source.title,
          detail:
            entry.kind === "replaceWithMight"
              ? m.change_might_by_amount({ amount: entry.amount })
              : m.reduce_might_by_an_additional_value1({ value1: Math.abs(entry.amount) }),
        };
    }
    if (action.type === "chooseTargets" && action.costs?.flat().length === 1) {
      const card = entities.get(action.costs.flat()[0]!);
      if (card) {
        const full = actionChoiceLabel(state, action);
        const boundary = full.indexOf(" → ");
        return {
          visual: <RiftboundCardFace entity={card} as="div" fill fullImageChrome="edge-to-edge" />,
          ...(boundary >= 0 && {
            label: full.slice(0, boundary),
            detail: full.slice(boundary + 3),
            accessibleLabel: full,
          }),
        };
      }
    }
    return {};
  };
  return (
    <>
      <DecisionOptions
        label={m.available_actions()}
        options={options.map((action, index) => ({
          id: String(index),
          label: actionChoiceLabel(state, action),
          subdued:
            ("pay" in action && !action.pay) ||
            (action.type === "chooseTargets" && action.payCost === false),
          detail: unfundable.get(action),
          ...presentation(action),
          disabled: unfundable.has(action),
        }))}
        onChoose={(id) => onChoose(options[Number(id)]!)}
      />
      {more && (
        <button className="riftbound-game-link" onClick={onMore}>
          {m.more_choices()}
        </button>
      )}
    </>
  );
}

function InspectedCardChoices({
  state,
  actions,
  onChoose,
}: {
  state: GameState;
  actions: Action[];
  onChoose: (a: Action) => void;
}) {
  const viewerId = riftboundDecider(state);
  const visible = useMemo(() => riftboundDecisionEntities(state, viewerId), [state, viewerId]);
  const cards =
    state.prompt?.type === "inspectReplacement"
      ? state.prompt.cards.flatMap((id) => {
          const card = visible.get(id);
          return card ? [card] : [];
        })
      : [];
  return (
    <SimulatorEntityVisualProvider renderer={RiftboundEntityVisual}>
      <CardGrid
        entities={cards}
        columns={Math.min(3, Math.max(1, cards.length))}
        compact
        animated={false}
        scrollable={false}
        renderCard={(card) => (
          <div className="riftbound-inspected-choice">
            <div className="riftbound-inspected-art">
              <RiftboundPileReveal
                origin={pileOrigin(state, card.id)}
                index={cards.indexOf(card)}
                entity={card}
              >
                <RiftboundCardFace entity={card} as="div" fill fullImageChrome="edge-to-edge" />
              </RiftboundPileReveal>
            </div>
            <strong>{card.title}</strong>
            <DecisionOptions
              label={m.destination_for_title({ title: card.title })}
              options={actions.flatMap((action, index) =>
                action.type === "inspectReplacement" && action.card === card.id
                  ? [
                      {
                        id: String(index),
                        label:
                          action.decision === "keep"
                            ? m.keep_in_deck()
                            : action.decision === "play"
                              ? m.play()
                              : m.banish(),
                        icon:
                          action.decision === "keep" ? (
                            <Archive size={17} />
                          ) : action.decision === "play" ? (
                            <Play size={17} />
                          ) : (
                            <Ban size={17} />
                          ),
                      },
                    ]
                  : [],
              )}
              onChoose={(id) => onChoose(actions[Number(id)]!)}
            />
          </div>
        )}
      />
    </SimulatorEntityVisualProvider>
  );
}

export function paymentAmountChoices(
  state: GameState,
  draft: Extract<Action, { type: "payPower" | "payEnergy" }>,
) {
  const viewerId = riftboundDecider(state);
  const player = state.players[viewerId];
  const gear =
    state.resolution && hasCardKind(getGameplayCard(state.resolution.item.source.cardId), "gear");
  const available =
    draft.type === "payEnergy"
      ? player.energy +
        (state.showdown && !state.showdown.closed ? (player.showdownEnergy ?? 0) : 0)
      : [
          ...Object.values(player.power),
          ...Object.values(gear ? (player.gearPower ?? {}) : {}),
        ].reduce((a, b) => a + b, 0);
  const amounts = smallNumberChoices({ min: 0, max: available, step: 1 });
  return { available, amounts, unit: draft.type === "payEnergy" ? m.energy() : m.power() };
}

/** Shared ordering, allocation and bounded-number controls; only the mapping is game-specific. */
function CompositeChoice({
  state,
  draft,
  onChange,
  onChoose,
}: {
  state: GameState;
  draft: Action;
  onChange: (action: Action) => void;
  onChoose: (action: Action) => void;
}) {
  const viewerId = riftboundDecider(state);
  const entities = useMemo(() => riftboundDecisionEntities(state, viewerId), [state, viewerId]);
  const prompt = state.prompt;
  const width = useContext(PhoneWidth);
  const originalIds =
    prompt?.type === "orderTriggers"
      ? prompt.ids
      : prompt?.type === "damage" || prompt?.type === "splitDamage"
        ? prompt.targets
        : prompt?.type === "inspectDeck" ||
            prompt?.type === "recycleOrder" ||
            prompt?.type === "playOrder"
          ? prompt.cards
          : [];
  const title = (id: string) =>
    entities.get(state.triggers.find((t) => t.id === id)?.source.id ?? id)?.title ?? m.card();
  const name = (id: string) => {
    const label = title(id);
    const copies = originalIds.filter((other) => title(other) === label);
    return copies.length > 1
      ? m.label_copy_value2({ label, value2: copies.indexOf(id) + 1 })
      : label;
  };
  const order =
    draft.type === "assignDamage"
      ? draft.order
      : draft.type === "orderTriggers"
        ? draft.ids
        : draft.type === "chooseCards"
          ? (draft.order ??
            (["playOrder", "recycleOrder"].includes(state.prompt?.type ?? "")
              ? draft.cards
              : undefined))
          : undefined;
  const option = (id: string) => {
    const entity = entities.get(state.triggers.find((t) => t.id === id)?.source.id ?? id);
    const copies = originalIds.filter((other) => title(other) === title(id));
    return {
      id,
      label: name(id),
      visual: entity && (
        <>
          <RiftboundCardFace entity={entity} as="div" fill fullImageChrome="edge-to-edge" />
          {draft.type === "orderTriggers" && !!width && copies.length > 1 && (
            <span className="riftbound-trigger-copy">
              {String.fromCharCode(65 + copies.indexOf(id))}
            </span>
          )}
        </>
      ),
    };
  };
  if (
    order &&
    (draft.type === "orderTriggers" ||
      (draft.type === "chooseCards" &&
        (prompt?.type === "playOrder" || prompt?.type === "recycleOrder")))
  ) {
    const action = (ids: string[]): Action =>
      draft.type === "orderTriggers" ? { ...draft, ids } : { ...draft, cards: ids };
    const rune = prompt?.type === "recycleOrder";
    const trigger = draft.type === "orderTriggers";
    const inline = trigger && width >= order.length * 46 + 124;
    const editor = (
      <DecisionOrder
        inline={inline}
        items={order.map(option)}
        moveLabel={(name, direction) =>
          direction === "earlier" ? m.move_name_earlier({ name }) : m.move_name_later({ name })
        }
        label={rune ? m.rune_deck_order() : trigger ? m.trigger_order() : m.play_order()}
        quickFirst={rune}
        firstLabel={
          rune
            ? order.length === 2
              ? ""
              : m.rune_deck_drawn_earlier()
            : trigger
              ? m.rb_chain_first_later()
              : m.play_first()
        }
        confirmLabel={
          rune
            ? m.return_runes_in_this_order()
            : trigger
              ? inline
                ? m.confirm()
                : m.place_in_this_order()
              : m.play_in_this_order()
        }
        onChange={(ids) => onChange(action(ids))}
        canSubmit={(ids) => applyAction(state, viewerId, action(ids)).ok}
        onSubmit={(ids) => onChoose(action(ids))}
      />
    );
    return inline ? (
      <div className="riftbound-trigger-strip">
        <span
          className="riftbound-order-direction"
          role="img"
          aria-label={m.rb_chain_first_later()}
          title={m.rb_chain_first_later()}
        >
          <ArrowLeft size={17} aria-hidden="true" />
          {m.rb_resolve()}
        </span>
        {editor}
      </div>
    ) : (
      editor
    );
  }
  if (
    draft.type === "assignSplitDamage" &&
    prompt?.type === "splitDamage" &&
    prompt.targets.length === 2
  ) {
    const [a, b] = prompt.targets;
    const total = prompt.amount;
    const min = total >= 2 ? 1 : 0;
    const max = total - min;
    const first = draft.allocations[a!] ?? 0;
    const balanced =
      first >= min && first <= max && first + (draft.allocations[b!] ?? 0) === total
        ? first
        : Math.ceil(total / 2);
    const split = (n: number): Action => ({ ...draft, allocations: { [a!]: n, [b!]: total - n } });
    return (
      <DecisionSplit
        items={[option(a!), option(b!)]}
        total={total}
        min={min}
        max={max}
        firstAmount={balanced}
        onChange={(n) => onChange(split(n))}
        confirmLabel={m.deal_total_damage({ total })}
        onConfirm={() => {
          const action = split(balanced);
          if (applyAction(state, viewerId, action).ok) onChoose(action);
        }}
      />
    );
  }
  let input: InteractionInput;
  let value: InteractionSubmissionValue;
  const text = {
    key: order
      ? state.prompt?.type === "inspectDeck"
        ? m.drag_cards_into_deck_order()
        : state.prompt?.type === "playOrder"
          ? m.put_the_card_you_want_to_play_first_at_the()
          : state.prompt?.type === "recycleOrder"
            ? m.order_the_runes_as_they_should_return_to_the_rune()
            : m.drag_cards_to_set_the_order()
      : draft.type === "assignSplitDamage" && state.prompt?.type === "splitDamage"
        ? m.assign_value1_damage({ value1: state.prompt.amount })
        : draft.type === "payPower"
          ? m.choose_power_to_spend_label()
          : m.choose_energy_to_spend(),
  };
  if (order) {
    input = {
      kind: "entity-partition",
      id: "choice",
      text,
      required: true,
      entityKind: "card",
      assignment: "exhaustive",
      routes: [
        {
          id: "order",
          text: { key: state.prompt?.type === "inspectDeck" ? m.remaining_deck() : m.resolution() },
          kind: "destination",
          ordered: true,
          orderDirection: "top-first",
          min: order.length,
          max: order.length,
        },
      ],
      candidates: order.map((id) => ({
        entity: { kind: "card", instanceId: id },
        text: { key: name(id) },
        enabled: true,
      })),
    };
    value = { order };
  } else if (draft.type === "assignSplitDamage" && state.prompt?.type === "splitDamage") {
    const p = state.prompt;
    input = {
      kind: "entity-allocation",
      id: "choice",
      text,
      required: true,
      role: "target",
      entityKinds: ["card"],
      totalMin: p.amount,
      totalMax: p.amount,
      candidates: p.targets.map((id) => ({
        entity: { kind: "card", instanceId: id },
        text: { key: name(id) },
        enabled: true,
        min: p.amount >= p.targets.length ? 1 : 0,
        max: p.amount >= p.targets.length ? p.amount - p.targets.length + 1 : 1,
      })),
    };
    value = draft.allocations;
  } else if (draft.type === "payPower" || draft.type === "payEnergy") {
    const { available, amounts, unit } = paymentAmountChoices(state, draft);
    if (amounts) {
      return (
        <div className="riftbound-funded-amount">
          <p>
            {available} {unit} {m.available()}
          </p>
          <div
            role="group"
            aria-label={m.choose_unit_to_spend({ unit })}
            className="riftbound-spend-tokens"
            data-resource={unit}
          >
            {amounts.map((amount) => (
              <button
                type="button"
                key={amount}
                aria-label={m.spend_amount_unit({ amount, unit })}
                title={m.spend_amount_unit({ amount, unit })}
                disabled={!applyAction(state, viewerId, { ...draft, amount }).ok}
                onClick={() => onChoose({ ...draft, amount })}
              >
                <b>{amount}</b>
                <small>{amount ? m.rb_spend() : m.skip()}</small>
              </button>
            ))}
          </div>
        </div>
      );
    }
    input = { kind: "number", id: "choice", text, required: true, min: 0, max: available, step: 1 };
    value = draft.amount;
  } else return null;
  const view: EngineInteractionView = {
    protocolVersion: 2,
    gameSlug: "riftbound",
    actorId: viewerId,
    stateVersion: state.events.length,
    status: "choosing",
    resolution: {
      actingPlayerId: viewerId,
      pendingCount: 1,
      currentEffect: { id: "native-choice", text },
      currentStep: { index: 1, count: 1, text },
    },
    actions: [
      {
        id: "native-choice",
        requestId: "native-choice",
        intent: "choose-option",
        text,
        enabled: applyAction(state, viewerId, draft).ok,
        inputs: [input],
      },
    ],
  };
  const change = (_id: string, next: InteractionSubmissionValue) => {
    if (isPartition(next) && next.order) {
      if (draft.type === "assignDamage") onChange({ ...draft, order: next.order });
      if (draft.type === "orderTriggers") onChange({ ...draft, ids: next.order });
      if (draft.type === "chooseCards")
        onChange(draft.order ? { ...draft, order: next.order } : { ...draft, cards: next.order });
    } else if (draft.type === "assignSplitDamage" && isAllocation(next)) {
      onChange({ ...draft, allocations: next });
    } else if (
      (draft.type === "payPower" || draft.type === "payEnergy") &&
      typeof next === "number"
    )
      onChange({ ...draft, amount: next });
  };
  return (
    <InteractionResolutionPrompt
      view={view}
      viewerId={viewerId}
      values={{ choice: value }}
      embedded
      orderedLabels={
        order && state.prompt?.type !== "inspectDeck"
          ? {
              label: m.resolution_order(),
              first: m.first(),
              last: m.last(),
              confirm: m.resolve_order(),
            }
          : undefined
      }
      onChange={change}
      onConfirm={() => {
        if (applyAction(state, viewerId, draft).ok) onChoose(draft);
      }}
      actionPresentation={{
        title: order
          ? m.resolve_in_this_order()
          : draft.type === "assignSplitDamage"
            ? m.divide_damage()
            : m.choose_an_amount(),
        submitLabel: order
          ? m.resolve_order()
          : draft.type === "assignSplitDamage"
            ? m.deal_damage()
            : m.spend_resources(),
      }}
      renderCandidate={(_input, id) => {
        const entity = entities.get(state.triggers.find((t) => t.id === id)?.source.id ?? id);
        return entity ? (
          <div className="riftbound-ordered-art">
            <RiftboundCardFace entity={entity} as="div" fill fullImageChrome="edge-to-edge" />
            {name(id) !== title(id) && <small className="riftbound-copy-caption">{name(id)}</small>}
          </div>
        ) : (
          <span>{name(id)}</span>
        );
      }}
    />
  );
}

export function RiftboundPromptChoice({
  state,
  draft,
  boardTargeting,
  offboardIds,
  onTarget,
  emptyBoardTargets = false,
  battlefieldTargets = false,
  onChange,
  onChoose,
}: {
  state: GameState;
  draft: Action;
  boardTargeting: boolean;
  offboardIds?: string[];
  onTarget?: (id: string) => void;
  emptyBoardTargets?: boolean;
  battlefieldTargets?: boolean;
  onChange: (a: Action) => void;
  onChoose: (a: Action) => void;
}) {
  const viewerId = riftboundDecider(state);
  const visible = useMemo(() => riftboundDecisionEntities(state, viewerId), [state, viewerId]);
  const remainder =
    draft.type === "chooseCards" &&
    state.prompt?.type === "inspectDeck" &&
    state.prompt.orderRemainder;
  const composite =
    ["assignDamage", "orderTriggers", "assignSplitDamage", "payPower", "payEnergy"].includes(
      draft.type,
    ) ||
    (draft.type === "chooseCards" &&
      ["playOrder", "recycleOrder"].includes(state.prompt?.type ?? ""));
  if (composite)
    return <CompositeChoice state={state} draft={draft} onChange={onChange} onChoose={onChoose} />;
  const legal = applyAction(state, viewerId, draft).ok;
  const direct = promptUsesDirectSelection(state);
  // The asking card's printed text explains what a choice does; the generic
  // line alone leaves engine-driven target prompts unexplained.
  const activePrompt = state.prompt;
  const effectCardId =
    activePrompt?.type === "targets"
      ? activePrompt.trigger.source.cardId
      : activePrompt?.type === "triggerSubject"
        ? state.triggers.find((entry) => entry.id === activePrompt.trigger)?.source.cardId
        : undefined;
  const effectText = effectCardId
    ? matchRulesText(effectCardId, gameplayCardsById.get(effectCardId)?.rulesText)
    : undefined;
  let submitLabel: string = direct ? m.skip() : m.use_selected_targets();
  if (draft.type === "chooseTargetSubset" || draft.type === "chooseTargets") {
    const count = draft.targets.flat().length;
    submitLabel =
      direct && emptyBoardTargets
        ? m.skip_this_target()
        : count
          ? m.confirm_count_targetvalue2({ count, value2: count === 1 ? "" : "s" })
          : m.continue_without_targets();
    if (
      draft.type === "chooseTargets" &&
      draft.payCost !== false &&
      !count &&
      activePrompt?.type === "targets" &&
      !activePrompt.candidates.length
    ) {
      const ability = activePrompt.trigger.ability;
      const [first, second] = ability.effects;
      submitLabel = m.use_ability();
      if (ability.exhaust) {
        submitLabel =
          first?.type === "inspectDeck" && first.reveal && typeof first.amount === "number"
            ? m.rb_exhaust_reveal({ count: first.amount })
            : m.rb_exhaust_activate();
      } else if (
        ability.effects.length === 2 &&
        first?.type === "discard" &&
        first.amount === 1 &&
        second?.type === "channel" &&
        second.amount === 1 &&
        second.exhausted &&
        !second.player
      ) {
        submitLabel = m.rb_discard_channel();
      }
    }
  } else if (draft.type === "chooseCards") {
    const count = draft.cards.length;
    submitLabel = count
      ? m.confirm_count_cardvalue2({ count, value2: count === 1 ? "" : "s" })
      : activePrompt?.type === "selectCards" && state.resolution?.remaining[0]?.type === "playCard"
        ? m.rb_skip_play()
        : m.choose_none();
    if (!count && playsInspectedCard(state) && recyclesInspectedRemainder(state))
      submitLabel = m.rb_skip_recycle();
    if (!count && activePrompt?.type === "inspectDeck" && activePrompt.destination === "draw")
      submitLabel = recyclesInspectedRemainder(state)
        ? m.draw_none_recycle_all_value1({ value1: activePrompt.cards.length })
        : m.draw_none();
    if (!count && activePrompt?.type === "inspectDeck" && activePrompt.destination === "recycle")
      submitLabel = m.recycle_none();
    if (activePrompt?.type === "cards") {
      const labels: Partial<Record<typeof activePrompt.reason, string>> = {
        predict: m.leave_on_top(),
        readyEntry: m.play_exhausted(),
        tokenReplacement: activePrompt.tokenCardId
          ? m.create_value1({ value1: matchCardName(activePrompt.tokenCardId) })
          : m.create_original_token(),
        deathSacrifice: m.sacrifice_no_unit(),
        spendBuff: count
          ? m.spend_count_buffvalue2_value3({
              count,
              value2: count === 1 ? "" : "s",
              value3: [...new Set(draft.cards)]
                .map((id) => visible.get(id)?.title ?? "unit")
                .join(", "),
            })
          : m.keep_buffs(),
        readyBySpendingBuff: count
          ? m.ready_value1_spend_count_buffvalue3({
              value1: draft.cards.map((id) => visible.get(id)?.title ?? "unit").join(", "),
              count,
              value3: count === 1 ? "" : "s",
            })
          : m.keep_buffs(),
      };
      submitLabel = labels[activePrompt.reason] ?? submitLabel;
    }
  }
  if (
    activePrompt?.type === "cards" &&
    !boardTargeting &&
    (activePrompt.reason === "readyEntry" || activePrompt.reason === "predict") &&
    activePrompt.options.length === 1 &&
    draft.type === "chooseCards" &&
    activePrompt.max === 1
  ) {
    const id = activePrompt.options[0]!;
    const card = visible.get(id);
    const predict = activePrompt.reason === "predict";
    if (card)
      return (
        <div className="riftbound-single-card-decision">
          <div className="riftbound-single-card-face">
            <RiftboundPileReveal origin={pileOrigin(state, id)} entity={card}>
              <RiftboundCardFace entity={card} as="div" fill />
            </RiftboundPileReveal>
          </div>
          <div>
            <strong>{card.title}</strong>
            <div className="riftbound-single-card-actions">
              {[[id], []].map((cards) => (
                <button
                  key={cards.length}
                  type="button"
                  className="riftbound-game-button"
                  disabled={!applyAction(state, viewerId, { ...draft, cards }).ok}
                  onClick={() => onChoose({ ...draft, cards })}
                >
                  {cards.length
                    ? predict
                      ? m.recycle()
                      : m.play_ready()
                    : predict
                      ? m.leave_on_top()
                      : m.play_exhausted()}
                </button>
              ))}
            </div>
          </div>
        </div>
      );
  }
  if (
    activePrompt?.type === "inspectDeck" &&
    activePrompt.cards.length === 1 &&
    activePrompt.options.includes(activePrompt.cards[0]!) &&
    activePrompt.destination === "recycle" &&
    activePrompt.remainder === "kept" &&
    draft.type === "chooseCards"
  ) {
    const id = activePrompt.cards[0]!;
    const card = visible.get(id);
    if (card)
      return (
        <div className="riftbound-single-card-decision">
          <div className="riftbound-single-card-face">
            <RiftboundPileReveal origin={pileOrigin(state, id)} entity={card}>
              <RiftboundCardFace entity={card} as="div" fill />
            </RiftboundPileReveal>
          </div>
          <div>
            <strong>{card.title}</strong>
            <div className="riftbound-single-card-actions">
              {[true, false].map((recycle) => {
                const action: Action = {
                  ...draft,
                  cards: recycle ? [id] : [],
                  ...(activePrompt.orderRemainder ? { order: recycle ? [] : [id] } : {}),
                };
                return (
                  <button
                    type="button"
                    className="riftbound-game-button"
                    key={String(recycle)}
                    disabled={!applyAction(state, viewerId, action).ok}
                    onClick={() => onChoose(action)}
                  >
                    {recycle ? m.recycle() : m.rb_keep_on_deck()}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
  }
  const selectionRules =
    activePrompt?.type === "selectCards" && !boardTargeting && state.resolution
      ? matchRulesText(
          state.resolution.item.source.cardId,
          gameplayCardsById.get(state.resolution.item.source.cardId)?.rulesText,
        )
      : undefined;
  return (
    <>
      {selectionRules && (
        <p className="riftbound-action-hint">
          <RiftboundRulesText text={selectionRules} omitReminderText />
        </p>
      )}
      {!boardTargeting &&
        (offboardIds &&
        onTarget &&
        (draft.type === "chooseTargets" || draft.type === "chooseTargetSubset") ? (
          <RiftboundTargetChoices
            state={state}
            viewerId={viewerId}
            ids={offboardIds}
            selected={draft.targets.flat()}
            onChoose={onTarget}
          />
        ) : (
          <RiftboundPromptEditor
            offboardIds={offboardIds}
            viewerId={viewerId}
            state={state}
            draft={draft}
            onChange={onChange}
            hideRemainder={!!remainder}
            rulesInTray
          />
        ))}
      {remainder && draft.type === "chooseCards" && (draft.order?.length ?? 0) > 1 && (
        <CompositeChoice state={state} draft={draft} onChange={onChange} onChoose={onChoose} />
      )}
      {direct &&
        boardTargeting &&
        (!activePrompt || !["cards", "selectCards"].includes(activePrompt.type)) && (
          <div role="status">
            {emptyBoardTargets ? (
              <p className="riftbound-action-hint">{m.no_eligible_targets_for_this_step()}</p>
            ) : state.prompt?.type === "cards" && state.prompt.reason === "discard" ? (
              <p className="riftbound-action-hint">
                {m.choose_value1_value2_from_your_hand_to_discard({
                  value1: state.prompt.max,
                  value2: state.prompt.max === 1 ? m.card_singular() : m.card_plural(),
                })}
              </p>
            ) : (
              <>
                {effectText &&
                  activePrompt?.type !== "triggerSubject" &&
                  !(activePrompt?.type === "targets" && activePrompt.candidates.length > 1) && (
                    <p className="riftbound-action-hint riftbound-choose-effect">
                      <RiftboundRulesText text={effectText} omitReminderText />
                    </p>
                  )}
                <p className="riftbound-action-hint">
                  {battlefieldTargets
                    ? m.choose_a_highlighted_battlefield()
                    : m.choose_a_highlighted_card()}
                </p>
              </>
            )}
          </div>
        )}
      {(!remainder || (draft.type === "chooseCards" && (draft.order?.length ?? 0) <= 1)) &&
        (!direct || legal) && (
          <button
            className="riftbound-game-button"
            disabled={!legal}
            onClick={() => onChoose(draft)}
          >
            {submitLabel}
          </button>
        )}
    </>
  );
}

function isAllocation(value: InteractionSubmissionValue): value is Record<string, number> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((n) => typeof n === "number")
  );
}
function isPartition(value: InteractionSubmissionValue): value is Record<string, string[]> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every(
      (ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string"),
    )
  );
}
