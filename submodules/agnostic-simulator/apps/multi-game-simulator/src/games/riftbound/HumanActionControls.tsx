import { matchCardName } from "./match-card-text";
import { m } from "../../i18n/messages";
import {
  RiftboundMulliganScene,
  RiftboundDamageOrderScene,
  RiftboundPriorityScene,
} from "./RiftboundDecisionScenes";
import { ChoiceChips } from "@tcg/simulator-ui";
import { RiftboundActionSummary } from "./RiftboundActionSummary";
import { RiftboundPromptEditor, RiftboundTargetChoices } from "./RiftboundPromptEditor";
import { usePaymentPreview } from "./use-payment-preview";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Checkbox, Group, NumberInput, Stack, Text } from "@mantine/core";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  applyAction,
  type Action,
  type GameState,
  type Location,
  type PlayerId,
} from "@tcg/riftbound-engine";
import type { Power } from "@tcg/riftbound-types";
import { riftboundActionLabel } from "./practice";
import { initialPromptDraft } from "./interaction-inventory";

const POWERS: Power[] = ["fury", "calm", "mind", "body", "chaos", "order", "universal"];
const canPay = (a: Action) =>
  [
    "play",
    "activate",
    "chooseTargets",
    "move",
    "hide",
    "payEffect",
    "payDeathReplacement",
    "payPower",
    "payEnergy",
  ].includes(a.type) ||
  (a.type === "payEquip" && a.pay);

/** Human choices supplement the deliberately bounded bot suggestions. All go through applyAction. */
export function HumanActionControls({
  state,
  actions,
  more,
  onMore,
  onAction,
  onPayment,
  viewerId = "p1",
  contextual = false,
  draft: controlledDraft,
  onDraftChange,
  onCancel,
  boardTargeting = false,
  paymentOnly = false,
}: {
  state: GameState;
  viewerId?: PlayerId;
  actions: Action[];
  more: boolean;
  onMore: () => void;
  onAction: (action: Action) => void;
  onPayment?: (actions: readonly Action[]) => void;
  contextual?: boolean;
  draft?: Action | null;
  onDraftChange?: (action: Action | null) => void;
  onCancel?: () => void;
  boardTargeting?: boolean;
  paymentOnly?: boolean;
}) {
  const [storedDraft, setStoredDraft] = useState<Action | null>(() => {
    const editable = [
      "splitDamage",
      "cards",
      "selectCards",
      "inspectDeck",
      "triggerSubject",
      "targetSubset",
      "targets",
      "choice",
      "showdown",
      "token",
      "payPower",
      "payEnergy",
    ];
    return state.prompt && editable.includes(state.prompt.type) && actions[0]
      ? (initialPromptDraft(state, actions[0]) ?? structuredClone(actions[0]))
      : null;
  });
  const draft = controlledDraft === undefined ? storedDraft : controlledDraft;
  const setDraft = onDraftChange ?? setStoredDraft;
  const reviewHeading = useRef<HTMLElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const hadDraft = useRef(false);
  useEffect(() => {
    if (draft) reviewHeading.current?.focus();
    else if (hadDraft.current)
      controls.current?.querySelector<HTMLButtonElement>("button")?.focus();
    hadDraft.current = !!draft;
  }, [!!draft]);
  // Keep progression reachable even when a bounded suggestions page contains only rune actions.
  const priorityActions = useMemo(() => {
    if (state.prompt || contextual) return actions;
    const primary: Action =
      state.showdown || state.chain.length ? { type: "pass" } : { type: "endTurn" };
    if (actions.some((action) => action.type === primary.type)) return actions;
    return applyAction(state, viewerId, primary).ok ? [...actions, primary] : actions;
  }, [state, actions, viewerId, contextual]);
  const [moving, setMoving] = useState<string[]>([]);
  const [destination, setDestination] = useState<Location>(`${viewerId}:base`);
  const name = (id: string) => {
    const card = state.cards[id];
    if (card) return matchCardName(card.cardId);
    const trigger = state.triggers.find((t) => t.id === id);
    if (trigger)
      return m.value1_ability_abilityid({
        value1: matchCardName(trigger.source.cardId),
        abilityId: trigger.abilityId ?? "—",
      });
    return id === `${viewerId}:base`
      ? m.your_base()
      : state.battlefields.find((f) => f.id === id)?.cardId
        ? `${matchCardName(state.battlefields.find((f) => f.id === id)!.cardId)} (Battlefield ${state.battlefields.findIndex((f) => f.id === id) + 1})`
        : id;
  };
  const preview = usePaymentPreview(state, draft, !!onPayment, viewerId);
  const legal = useMemo(
    () => (draft && !preview ? applyAction(state, viewerId, draft) : null),
    [state, draft, !!preview, viewerId],
  );
  const order =
    draft?.type === "assignDamage"
      ? draft.order
      : draft?.type === "orderTriggers"
        ? draft.ids
        : draft?.type === "chooseCards" &&
            ["playOrder", "recycleOrder"].includes(state.prompt?.type ?? "")
          ? draft.cards
          : draft?.type === "chooseCards"
            ? draft.order
            : undefined;
  const reorder = (index: number, shift: number) => {
    if (!draft || !order) return;
    const updated = [...order];
    [updated[index], updated[index + shift]] = [updated[index + shift]!, updated[index]!];
    if (draft.type === "assignDamage") setDraft({ ...draft, order: updated });
    else if (draft.type === "orderTriggers") setDraft({ ...draft, ids: updated });
    else if (draft.type === "chooseCards")
      setDraft(draft.order ? { ...draft, order: updated } : { ...draft, cards: updated });
  };
  const payment = draft && canPay(draft) ? draft : null;
  const power = payment && "power" in payment ? payment.power : undefined;
  const energy = payment && "energyPayment" in payment ? payment.energyPayment : undefined;
  const setPower = (value: Power[] | undefined) => {
    if (!draft) return;
    switch (draft.type) {
      case "play":
      case "activate":
      case "chooseTargets":
      case "move":
      case "hide":
      case "payEffect":
      case "payDeathReplacement":
      case "payPower":
        setDraft({ ...draft, power: value });
        break;
      case "payEquip":
        if (draft.pay) setDraft({ ...draft, power: value });
        break;
    }
  };
  const setEnergy = (value: { spell?: number; showdown?: number; unit?: number } | undefined) => {
    if (!draft) return;
    switch (draft.type) {
      case "play":
      case "activate":
      case "chooseTargets":
      case "move":
      case "hide":
      case "payEffect":
      case "payDeathReplacement":
      case "payEnergy":
        setDraft({ ...draft, energyPayment: value });
        break;
      case "payEquip":
        if (draft.pay) setDraft({ ...draft, energyPayment: value });
        break;
    }
  };
  const details: string[] = [];
  if (draft) {
    if ("ability" in draft) details.push(m.ability_ability({ ability: draft.ability }));
    if ("modes" in draft && draft.modes?.length)
      details.push(m.modes_value1({ value1: draft.modes.map((n) => n + 1).join(", ") }));
    if ("repeat" in draft && draft.repeat?.length)
      details.push(m.repeat_choices_value1({ value1: draft.repeat.map((n) => n + 1).join(", ") }));
    if ("costs" in draft)
      draft.costs?.forEach((ids, i) =>
        details.push(
          m.card_cost_value1_value2({ value1: i + 1, value2: ids.map(name).join(", ") || "none" }),
        ),
      );
    if ("costOrder" in draft && draft.costOrder)
      details.push(
        m.cost_order_value1({
          value1: draft.costOrder
            .map((step) =>
              typeof step === "number"
                ? `card cost ${step + 1}`
                : step === "xp"
                  ? m.xp()
                  : "exhaust source",
            )
            .join(" → "),
        }),
      );
    if ("destinations" in draft && draft.destinations?.length)
      details.push(m.destinations_value1({ value1: draft.destinations.map(name).join(", ") }));
    if (draft.type === "play") {
      if (draft.payAdditional) details.push(m.pay_the_additional_cost());
      if (draft.additionalPower)
        details.push(
          m.additional_power_additionalpower({ additionalPower: draft.additionalPower }),
        );
      if (draft.alternateCost) details.push(m.use_the_alternate_cost());
      if (draft.chosenTag) details.push(m.chosen_tag_chosentag({ chosenTag: draft.chosenTag }));
      if (draft.showOff)
        details.push(m.show_off_value1({ value1: draft.showOff.flat().map(name).join(", ") }));
      if (draft.discountPower)
        details.push(
          m.discount_allocated_to_power_discountpower({ discountPower: draft.discountPower }),
        );
      if (draft.optionalCostPower?.length)
        details.push(
          m.optional_cost_power_discounts_value1({ value1: draft.optionalCostPower.join(", ") }),
        );
      if (draft.playDiscounts?.length)
        details.push(
          m.optional_discounts_value1({ value1: draft.playDiscounts.map(name).join(", ") }),
        );
      if (draft.playDiscountPayments)
        Object.values(draft.playDiscountPayments).forEach((ids) =>
          details.push(m.exhaust_for_discount_value1({ value1: ids.map(name).join(", ") })),
        );
      if (draft.trashOption !== undefined)
        details.push(m.trash_play_option_value1({ value1: draft.trashOption + 1 }));
      if (draft.dragonRoost)
        details.push(
          m.pay_dragon_roost_cost_at_value1({
            value1:
              typeof draft.dragonRoost === "string"
                ? name(draft.dragonRoost)
                : draft.dragonRoost.map(name).join(", "),
          }),
        );
    }
    if (
      draft.type === "chooseDamageReplacement" ||
      draft.type === "chooseDeathReplacement" ||
      draft.type === "chooseHarmReplacement"
    ) {
      const prompt = state.prompt;
      if (
        prompt?.type === "damageReplacement" ||
        prompt?.type === "deathReplacement" ||
        prompt?.type === "harmReplacement"
      ) {
        const option = prompt.options.find((o) => o.id === draft.replacement);
        if (option?.source)
          details.push(
            m.replacement_value1({
              value1: name(typeof option.source === "string" ? option.source : option.source.id),
            }),
          );
      }
    }
  }
  return (
    <div ref={controls} className="riftbound-decision-actions">
      {!draft && (
        <>
          {!contextual && (
            <RiftboundPriorityScene
              viewerId={viewerId}
              state={state}
              actions={priorityActions}
              onDraft={setDraft}
            />
          )}
          {state.phase === "mulligan" ? (
            <RiftboundMulliganScene viewerId={viewerId} state={state} onDraft={setDraft} />
          ) : state.prompt?.type === "damage" ? (
            <RiftboundDamageOrderScene
              viewerId={viewerId}
              state={state}
              actions={actions}
              onDraft={setDraft}
            />
          ) : (
            <Stack gap={4} aria-label={m.your_actions()}>
              {priorityActions
                .filter(
                  (action) =>
                    action.type !== "rune" &&
                    !(action.type === "pass" && (state.showdown || state.chain.length)),
                )
                .map((action, index) => (
                  <Button
                    key={index}
                    variant="light"
                    styles={{
                      label: { whiteSpace: "normal", textAlign: "left" },
                      root: { height: "auto", minHeight: 40, flexShrink: 0 },
                    }}
                    onClick={() => setDraft(structuredClone(action))}
                  >
                    {riftboundActionLabel(state, action, viewerId)}
                  </Button>
                ))}
              {actions.some((action) => action.type === "rune") && (
                <details>
                  <summary>{m.fund_runes_manually()}</summary>
                  <Stack gap={4}>
                    {actions
                      .filter((action) => action.type === "rune")
                      .map((action, index) => (
                        <Button
                          key={index}
                          variant="subtle"
                          size="compact-sm"
                          styles={{
                            label: { whiteSpace: "normal", textAlign: "left" },
                            root: { height: "auto", minHeight: 36 },
                          }}
                          onClick={() => setDraft(structuredClone(action))}
                        >
                          {riftboundActionLabel(state, action, viewerId)}
                        </Button>
                      ))}
                  </Stack>
                </details>
              )}
              {more && (
                <Button variant="subtle" onClick={onMore}>
                  {m.more_actions()}
                </Button>
              )}
            </Stack>
          )}
          {!contextual &&
            state.phase === "main" &&
            !state.prompt &&
            !state.showdown &&
            !state.chain.length && (
              <details>
                <summary>{m.move_a_group()}</summary>
                <Stack gap="xs">
                  <Text size="sm">{m.units_to_move()}</Text>
                  <RiftboundTargetChoices
                    state={state}
                    viewerId={viewerId}
                    selected={moving}
                    onChoose={(id) =>
                      setMoving(
                        moving.includes(id)
                          ? moving.filter((card) => card !== id)
                          : [...moving, id],
                      )
                    }
                    ids={Object.values(state.cards)
                      .filter(
                        (c) =>
                          c.controller === viewerId &&
                          c.zone === "board" &&
                          c.ready &&
                          getGameplayCard(c.cardId).kind === "unit",
                      )
                      .map((c) => c.id)}
                  />
                  <Text size="sm">{m.move_destination()}</Text>
                  <ChoiceChips
                    selectedIds={[destination]}
                    onSelect={(ids) => {
                      const selected = [
                        `${viewerId}:base` as const,
                        ...state.battlefields.map((f) => f.id),
                      ].find((id) => id === ids[0]);
                      if (selected) setDestination(selected);
                    }}
                    options={[
                      { id: `${viewerId}:base`, label: m.your_base() },
                      ...state.battlefields.map((f) => ({ id: f.id, label: name(f.id) })),
                    ]}
                  />
                  <Button
                    disabled={!moving.length}
                    onClick={() => setDraft({ type: "move", cards: moving, destination })}
                  >
                    {m.review_movement()}
                  </Button>
                </Stack>
              </details>
            )}
        </>
      )}
      <section className="riftbound-decision-review" aria-label={m.review_decision()}>
        {draft && (
          <Stack gap="sm">
            {!contextual && (
              <header ref={reviewHeading} tabIndex={-1}>
                <Text fw={600}>{m.review_decision()}</Text>
              </header>
            )}
            <Text fw={600}>{riftboundActionLabel(state, draft, viewerId)}</Text>
            {!contextual && (
              <RiftboundActionSummary viewerId={viewerId} state={state} action={draft} />
            )}
            {details.map((detail, i) => (
              <Text size="sm" key={i}>
                {detail}
              </Text>
            ))}
            {!boardTargeting && (
              <RiftboundPromptEditor
                viewerId={viewerId}
                state={state}
                draft={draft}
                onChange={setDraft}
              />
            )}
            {order && state.prompt?.type !== "inspectDeck" && (
              <Stack gap="xs">
                <Text size="sm">{m.resolve_in_this_order_use_the_arrows_to_change_it()}</Text>
                {order.map((id, i) => (
                  <Group key={`${id}:${i}`} wrap="nowrap">
                    <Text style={{ flex: 1 }}>
                      {i + 1}. {name(id)}
                    </Text>
                    <Button
                      aria-label={m.move_value1_earlier({ value1: name(id) })}
                      size="compact-sm"
                      disabled={i === 0}
                      onClick={() => reorder(i, -1)}
                    >
                      ↑
                    </Button>
                    <Button
                      aria-label={m.move_value1_later({ value1: name(id) })}
                      size="compact-sm"
                      disabled={i === order.length - 1}
                      onClick={() => reorder(i, 1)}
                    >
                      ↓
                    </Button>
                  </Group>
                ))}
              </Stack>
            )}
            {payment && (
              <details open={paymentOnly || undefined}>
                <summary>{m.resource_payment()}</summary>
                <Stack gap="xs" mt="xs">
                  {draft.type !== "payEnergy" && (
                    <>
                      <Checkbox
                        label={m.choose_power_to_spend()}
                        checked={power !== undefined}
                        onChange={(e) => setPower(e.currentTarget.checked ? [] : undefined)}
                      />
                      {power !== undefined &&
                        POWERS.map((p) => (
                          <NumberInput
                            key={p}
                            label={m.value1value2_power({
                              value1: p[0]!.toUpperCase(),
                              value2: p.slice(1),
                            })}
                            value={power.filter((v) => v === p).length}
                            min={0}
                            max={100}
                            allowDecimal={false}
                            onChange={(n) =>
                              setPower([
                                ...power.filter((v) => v !== p),
                                ...Array<Power>(typeof n === "number" ? n : 0).fill(p),
                              ])
                            }
                          />
                        ))}
                    </>
                  )}
                  {draft.type !== "payPower" && (
                    <>
                      <Checkbox
                        label={m.choose_restricted_energy_to_spend()}
                        checked={energy !== undefined}
                        onChange={(e) => setEnergy(e.currentTarget.checked ? {} : undefined)}
                      />
                      {energy !== undefined &&
                        (["spell", "showdown", "unit"] as const).map((pool) => (
                          <NumberInput
                            key={pool}
                            label={m.value1value2_energy({
                              value1: pool[0]!.toUpperCase(),
                              value2: pool.slice(1),
                            })}
                            value={energy[pool] ?? 0}
                            min={0}
                            max={100}
                            allowDecimal={false}
                            onChange={(n) =>
                              setEnergy({ ...energy, [pool]: typeof n === "number" ? n : 0 })
                            }
                          />
                        ))}
                    </>
                  )}
                  <Text size="xs">
                    {m.unchecked_choices_use_the_engine_s_payment_order_the_engine()}
                  </Text>
                </Stack>
              </details>
            )}
            {preview?.pending && <Text role="status">{m.preparing_payment()}</Text>}
            {preview?.error && <Alert color="red">{preview.error}</Alert>}
            {preview?.result?.status === "ready" && (
              <Stack gap={4} aria-label={m.payment_preview()}>
                <Text fw={600}>{m.payment()}</Text>
                {preview.result.actions.length === 1 ? (
                  <Text>{m.use_available_resources()}</Text>
                ) : (
                  preview.result.actions
                    .slice(0, -1)
                    .map((action, index) => (
                      <Text key={index}>{riftboundActionLabel(state, action, viewerId)}</Text>
                    ))
                )}
              </Stack>
            )}
            {preview?.result && preview.result.status !== "ready" && (
              <Alert color="yellow">
                {preview.result.status === "incomplete"
                  ? m.automatic_payment_could_not_be_completed_cancel_and_fund_runes()
                  : preview.result.reason}
              </Alert>
            )}
            {legal && !legal.ok && !boardTargeting && <Alert color="red">{legal.error}</Alert>}
            <footer>
              <Group>
                <Button
                  disabled={preview ? preview.result?.status !== "ready" : !legal?.ok}
                  onClick={() => {
                    if (preview?.result?.status === "ready" && onPayment)
                      onPayment(preview.result.actions);
                    else if (!preview && legal?.ok) onAction(draft);
                  }}
                >
                  {paymentOnly
                    ? draft.type === "play"
                      ? m.play_card()
                      : draft.type === "hide"
                        ? m.hide_face_down()
                        : m.use_ability()
                    : m.confirm_action()}
                </Button>
                <Button
                  variant="subtle"
                  onClick={() => {
                    setDraft(null);
                    onCancel?.();
                  }}
                >
                  {m.cancel()}
                </Button>
              </Group>
            </footer>
          </Stack>
        )}
      </section>
    </div>
  );
}
