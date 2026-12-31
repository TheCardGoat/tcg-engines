import { pileOrigin, RiftboundPileReveal } from "./RiftboundPileReveal";
import { RiftboundChoiceCard } from "./RiftboundChoiceCard";
import { choiceLabel } from "./choice-label";
import { matchCardName, matchRulesText } from "./match-card-text";
import { m } from "../../i18n/messages";
import { RiftboundCardFace, RiftboundEntityVisual } from "./RiftboundCardFace";
import { RiftboundRulesText } from "./RiftboundRulesText";
import { useMemo } from "react";
import { Button, Group, NumberInput, Stack, Text } from "@mantine/core";
import { CardGrid, ChoiceChips, SimulatorEntityVisualProvider } from "@tcg/simulator-ui";
import { riftboundDecisionEntities } from "./RiftboundActionSummary";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { hasCardKind } from "@tcg/riftbound-types";
import type { Action, GameState, PlayerId } from "@tcg/riftbound-engine";

export interface RiftboundPromptEditorProps {
  state: GameState;
  viewerId?: PlayerId;
  draft: Action;
  onChange: (action: Action) => void;
  offboardIds?: string[];
  hideRemainder?: boolean;
  rulesInTray?: boolean;
}

export function playsInspectedCard(state: GameState) {
  const prompt = state.prompt;
  const next = state.resolution?.remaining[0];
  return (
    prompt?.type === "inspectDeck" &&
    prompt.destination === "banished" &&
    prompt.max === 1 &&
    !!prompt.key &&
    next?.type === "playCard" &&
    typeof next.to === "object" &&
    "selected" in next.to &&
    next.to.selected === prompt.key
  );
}

export function recyclesInspectedRemainder(state: GameState) {
  const p = state.prompt;
  return (
    p?.type === "inspectDeck" &&
    state.resolution?.remaining.some(
      (effect) =>
        effect.type === "recycleCards" &&
        typeof effect.to === "object" &&
        "selected" in effect.to &&
        effect.to.selected === p.remainder,
    )
  );
}

/** Edits a local draft only. The caller validates and confirms it through the engine. */
export function RiftboundPromptEditor({
  state,
  draft,
  onChange,
  viewerId = "p1",
  offboardIds,
  hideRemainder = false,
  rulesInTray = false,
}: RiftboundPromptEditorProps) {
  const prompt = state.prompt;
  if (!prompt || prompt.player !== viewerId) return null;
  const name = (id: string) => {
    const card = state.cards[id];
    if (card) return matchCardName(card.cardId);
    if (id === `${viewerId}:base`) return m.your_base();
    if (id === (viewerId === "p1" ? "p2:base" : "p1:base")) return m.opponent_base();
    const field = state.battlefields.find((entry) => entry.id === id);
    return field ? matchCardName(field.cardId) : id;
  };
  // Physical copies have distinct labels as well as distinct IDs.
  const options = (ids: string[]) =>
    ids.map((id, index) => ({
      id,
      label: `${name(id)}${ids.some((other, i) => i !== index && name(other) === name(id)) ? ` · ${index + 1}` : ""}`,
    }));

  if (prompt.type === "choice" && draft.type === "chooseOption") {
    return (
      <ChoiceChips
        options={prompt.options.map((option, index) => ({
          id: String(index),
          label: choiceLabel(option.label),
        }))}
        selectedIds={[String(draft.option)]}
        onSelect={([id]) => {
          if (id !== undefined) onChange({ ...draft, option: Number(id) });
        }}
      />
    );
  }
  if ((prompt.type === "showdown" || prompt.type === "token") && draft.type === "chooseLocation") {
    return (
      <Stack gap={4} aria-label={m.choose_location()}>
        <Text size="xs">
          {prompt.type === "showdown" ? m.showdown_location() : m.token_destination()}
        </Text>
        <ChoiceChips
          options={options(prompt.locations)}
          selectedIds={[draft.location]}
          onSelect={([id]) => {
            const location = prompt.locations.find((candidate) => candidate === id);
            if (location) onChange({ ...draft, location });
          }}
        />
      </Stack>
    );
  }
  if (
    (prompt.type === "payPower" && draft.type === "payPower") ||
    (prompt.type === "payEnergy" && draft.type === "payEnergy")
  ) {
    const player = state.players[prompt.player];
    const gearSource =
      state.resolution && hasCardKind(getGameplayCard(state.resolution.item.source.cardId), "gear");
    // These are the currently funded pools; rune funding stays a separate action.
    const available =
      draft.type === "payEnergy"
        ? player.energy +
          (state.showdown && !state.showdown.closed ? (player.showdownEnergy ?? 0) : 0)
        : [
            ...Object.values(player.power),
            ...Object.values(gearSource ? (player.gearPower ?? {}) : {}),
          ].reduce((sum, value) => sum + value, 0);
    return (
      <NumberInput
        label={m.value1_to_spend({ value1: draft.type === "payPower" ? m.power() : m.energy() })}
        description={m.available_available({ available })}
        min={0}
        max={available}
        allowDecimal={false}
        value={draft.amount}
        onChange={(amount) =>
          onChange({ ...draft, amount: typeof amount === "number" ? amount : 0 })
        }
      />
    );
  }
  if (
    (prompt.type === "targets" && draft.type === "chooseTargets") ||
    (prompt.type === "targetSubset" && draft.type === "chooseTargetSubset")
  ) {
    const groups = prompt.type === "targets" ? prompt.candidates : prompt.targets;
    return (
      <Stack
        gap="xs"
        aria-label={prompt.type === "targets" ? m.choose_targets() : m.keep_targets()}
      >
        {groups.map((ids, index) => {
          const picked = draft.targets[index] ?? [];
          return (
            <Stack gap={4} key={index}>
              {ids.length === 0 ? (
                <Text size="sm">{m.no_eligible_targets_for_this_effect()}</Text>
              ) : groups.length > 1 ? (
                <Text size="xs">
                  {m.target_group()} {index + 1}
                </Text>
              ) : null}
              <RiftboundTargetChoices
                state={state}
                viewerId={viewerId}
                ids={ids}
                selected={picked}
                onChoose={(id) => {
                  const next = picked.includes(id)
                    ? picked.filter((entry) => entry !== id)
                    : [...picked, id];
                  onChange({
                    ...draft,
                    targets: groups.map((_, i) => (i === index ? next : (draft.targets[i] ?? []))),
                  });
                }}
              />
            </Stack>
          );
        })}
      </Stack>
    );
  }

  if (prompt.type === "splitDamage" && draft.type === "assignSplitDamage") {
    const allocated = prompt.targets.reduce((sum, id) => sum + (draft.allocations[id] ?? 0), 0);
    return (
      <Stack gap="xs" aria-label={m.divide_damage()}>
        <Text size="sm" role="status">
          {allocated} / {prompt.amount} {m.damage_assigned()}
        </Text>
        {prompt.targets.map((id) => (
          <NumberInput
            key={id}
            label={m.damage_to_value1({
              value1: options(prompt.targets).find((option) => option.id === id)?.label ?? name(id),
            })}
            aria-label={m.damage_to_value1_id({ value1: name(id), id })}
            min={0}
            max={prompt.amount}
            allowDecimal={false}
            value={draft.allocations[id] ?? 0}
            onChange={(value) =>
              onChange({
                ...draft,
                allocations: { ...draft.allocations, [id]: typeof value === "number" ? value : 0 },
              })
            }
          />
        ))}
        <Text size="xs" c={allocated === prompt.amount ? "dimmed" : "orange"}>
          {allocated === prompt.amount
            ? m.all_damage_assigned()
            : allocated > prompt.amount
              ? m.value1_damage_over_the_total({ value1: allocated - prompt.amount })
              : m.value1_damage_remaining({ value1: prompt.amount - allocated })}
        </Text>
      </Stack>
    );
  }

  if (prompt.type === "inspectReplacement" && draft.type === "inspectReplacement") {
    return (
      <Stack gap="xs" aria-label={m.inspected_card_replacement()}>
        <PromptCardGrid
          viewerId={viewerId}
          state={state}
          ids={prompt.cards}
          selected={[draft.card]}
          min={1}
          max={1}
          onSelect={([card]) => {
            if (card) onChange({ ...draft, card });
          }}
        />
        <ChoiceChips
          options={[
            { id: "keep", label: m.keep() },
            { id: "banish", label: m.banish() },
            { id: "play", label: m.play() },
          ]}
          selectedIds={[draft.decision]}
          onSelect={([decision]) => {
            if (decision === "keep" || decision === "banish" || decision === "play")
              onChange({ ...draft, decision });
          }}
        />
      </Stack>
    );
  }

  if (draft.type !== "chooseCards") return null;
  if (
    prompt.type !== "cards" &&
    prompt.type !== "selectCards" &&
    prompt.type !== "inspectDeck" &&
    prompt.type !== "triggerSubject"
  )
    return null;
  const candidates = prompt.type === "triggerSubject" ? prompt.cards : prompt.options;
  const min =
    prompt.type === "triggerSubject"
      ? 1
      : prompt.type === "inspectDeck"
        ? prompt.optional
          ? 0
          : 1
        : prompt.min;
  const max = prompt.type === "triggerSubject" ? 1 : prompt.max;
  const remainder =
    prompt.type === "inspectDeck" && prompt.orderRemainder
      ? (draft.order ?? prompt.cards.filter((id) => !draft.cards.includes(id)))
      : undefined;
  const select = (cards: string[]) => {
    // Keep the current relative order when a card returns to the remainder.
    if (prompt.type === "inspectDeck" && prompt.orderRemainder) {
      const rest = prompt.cards.filter((id) => !cards.includes(id));
      const order = [
        ...(remainder ?? []).filter((id) => rest.includes(id)),
        ...rest.filter((id) => !remainder?.includes(id)),
      ];
      onChange({ ...draft, cards, order });
    } else onChange({ ...draft, cards });
  };
  const inspection = prompt.type === "inspectDeck" ? prompt : undefined;
  const inspectionText =
    inspection && state.resolution
      ? matchRulesText(
          state.resolution.item.source.cardId,
          getGameplayCard(state.resolution.item.source.cardId).rulesText,
        )
      : undefined;
  const drawOne = inspection?.destination === "draw" && max === 1;
  const playOne = playsInspectedCard(state);
  const verb = playOne
    ? m.rb_banish_play()
    : inspection
      ? drawOne
        ? inspection.revealSelection
          ? m.reveal_draw()
          : m.draw()
        : inspection.destination === "recycle"
          ? m.recycle()
          : inspection.destination === "hand"
            ? m.take_into_hand()
            : m.choose()
      : prompt.type === "cards"
        ? (
            { recycle: m.recycle(), predict: m.recycle(), readyEntry: m.play_ready() } as Partial<
              Record<typeof prompt.reason, string>
            >
          )[prompt.reason]
        : undefined;
  const recycleRest = inspection && recyclesInspectedRemainder(state);
  return (
    <Stack
      gap="xs"
      data-card-picker={prompt.type === "inspectDeck" ? "inspect" : "choose"}
      aria-label={prompt.type === "inspectDeck" ? m.inspect_deck() : m.choose_cards()}
    >
      {playOne || drawOne ? (
        <Text size="sm" fw={600}>
          {playOne
            ? m.rb_banish_then_play()
            : inspection?.revealSelection
              ? m.choose_a_card_to_reveal_and_draw()
              : m.choose_a_card_to_draw()}
          {recycleRest && (
            <span className="riftbound-inspect-remainder"> {m.recycle_the_remaining_cards()}</span>
          )}
        </Text>
      ) : Math.min(candidates.length, max) === 1 && verb ? null : (
        <Text size="sm">
          {verb ?? m.choose()}{" "}
          {min === Math.min(candidates.length, max)
            ? min
            : `${min}–${Math.min(candidates.length, max)}`}{" "}
          {Math.min(candidates.length, max) === 1 ? m.card_singular() : m.card_plural()} ·{" "}
          {draft.cards.length} {m.selected()}
        </Text>
      )}
      {recycleRest && !drawOne && !playOne && (
        <Text size="sm">{m.recycle_the_remaining_cards()}</Text>
      )}
      {!rulesInTray && inspectionText && (
        <details>
          <summary>{m.card_rules()}</summary>
          <RiftboundRulesText text={inspectionText} omitReminderText />
        </details>
      )}
      <PromptCardGrid
        viewerId={viewerId}
        state={state}
        verb={verb}
        ids={inspection?.cards ?? offboardIds ?? candidates}
        eligible={inspection?.options}
        selected={draft.cards}
        max={max}
        min={min}
        onSelect={select}
      />
      {remainder && !hideRemainder && (
        <Stack gap={4} aria-label={m.remainder_order()}>
          <Text size="xs">{m.remaining_cards_first_to_last()}</Text>
          {remainder.map((id, index) => (
            <Group key={id} wrap="nowrap" gap={4}>
              <Text size="xs" style={{ flex: 1 }}>
                {index + 1}. {name(id)}
              </Text>
              {([-1, 1] as const).map((direction) => (
                <Button
                  key={direction}
                  variant="subtle"
                  size="compact-sm"
                  aria-label={m.move_remainder_value1_value2({
                    value1: name(id),
                    value2: direction < 0 ? "earlier" : "later",
                  })}
                  disabled={index + direction < 0 || index + direction >= remainder.length}
                  onClick={() => {
                    const order = [...remainder];
                    [order[index], order[index + direction]] = [
                      order[index + direction]!,
                      order[index]!,
                    ];
                    onChange({ ...draft, order });
                  }}
                >
                  {direction < 0 ? "↑" : "↓"}
                </Button>
              ))}
            </Group>
          ))}
        </Stack>
      )}
    </Stack>
  );
}

/** Shared card art/selection treatment; identities come only from the viewer projection. */
function PromptCardGrid({
  viewerId,
  state,
  ids,
  eligible,
  verb,
  selected,
  min,
  max,
  onSelect,
}: {
  state: GameState;
  viewerId: PlayerId;
  ids: string[];
  eligible?: string[];
  verb?: string;
  selected: string[];
  min: number;
  max: number;
  onSelect: (ids: string[]) => void;
}) {
  const visible = useMemo(() => riftboundDecisionEntities(state, viewerId), [state, viewerId]);
  const cards = ids.flatMap((id) => {
    const entity = visible.get(id);
    return entity ? [entity] : [];
  });
  const toggle = (id: string) => {
    if (selected.includes(id)) {
      if (max !== 1 || min === 0) onSelect(selected.filter((entry) => entry !== id));
    } else if (max === 1) onSelect([id]);
    else if (selected.length < max) onSelect([...selected, id]);
  };
  return (
    <SimulatorEntityVisualProvider renderer={RiftboundEntityVisual}>
      <div
        className="riftbound-prompt-grid"
        style={{
          maxWidth: Math.min(4, Math.max(1, cards.length)) * 152,
          marginInline: "auto",
          width: "100%",
        }}
      >
        <CardGrid
          entities={cards}
          columns={Math.min(4, Math.max(1, cards.length))}
          compact
          animated={false}
          showTitles={false}
          ariaLabel={m.choose_cards()}
          scrollable={false}
          interactionStateFor={(entity) =>
            selected.includes(entity.id) ? { kind: "selected", actionCount: 1 } : { kind: "idle" }
          }
          renderCard={(entity) => (
            <button
              type="button"
              className="riftbound-prompt-card"
              data-testid={`choice-card:${entity.id}`}
              aria-label={
                verb && (!eligible || eligible.includes(entity.id))
                  ? `${verb} · ${entity.title}`
                  : entity.title
              }
              aria-pressed={selected.includes(entity.id)}
              disabled={
                (eligible && !eligible.includes(entity.id)) ||
                (max > 1 && selected.length >= max && !selected.includes(entity.id))
              }
              onClick={() => toggle(entity.id)}
            >
              <span className="riftbound-tray-card-art">
                <RiftboundPileReveal
                  origin={pileOrigin(state, entity.id)}
                  index={ids.indexOf(entity.id)}
                  entity={entity}
                >
                  <RiftboundCardFace entity={entity} as="div" fill fullImageChrome="edge-to-edge" />
                </RiftboundPileReveal>
              </span>
              <span className="riftbound-prompt-card-caption">
                {entity.title}
                {eligible && !eligible.includes(entity.id) ? (
                  <small>{m.ineligible()}</small>
                ) : (
                  verb && <small className="riftbound-choice-verb">{verb}</small>
                )}
              </span>
            </button>
          )}
        />
      </div>
    </SimulatorEntityVisualProvider>
  );
}

/** Piles and chain items have no individual surface on the table. Use only visible faces. */
export function RiftboundTargetChoices({
  state,
  viewerId,
  ids,
  selected,
  onChoose,
}: {
  state: GameState;
  viewerId: PlayerId;
  ids: readonly string[];
  selected: readonly string[];
  onChoose: (id: string) => void;
}) {
  const entities = useMemo(() => riftboundDecisionEntities(state, viewerId), [state, viewerId]);
  const choices = ids.map((id) => {
    const chain = state.chain.findIndex((entry) => entry.id === id || entry.spell === id);
    const entity = entities.get(state.chain[chain]?.source.id ?? id);
    const title =
      entity?.title ??
      (id === viewerId ? m.you() : id === "p1" || id === "p2" ? m.opponent() : m.target());
    return { id, entity, title, position: chain < 0 ? undefined : state.chain.length - chain };
  });
  return (
    <div
      className="riftbound-offboard-targets"
      role="group"
      aria-label={m.choose_target_for_this_step()}
    >
      {choices.map(({ id, entity, title, position }, index) => {
        const duplicate = choices.some((other) => other.id !== id && other.title === title);
        const label =
          duplicate && position
            ? `${title} · ${m.chain()} ${position}`
            : duplicate
              ? `${title} · ${index + 1}`
              : title;
        return entity ? (
          <RiftboundChoiceCard
            key={id}
            targetId={id}
            origin={position ? undefined : pileOrigin(state, id)}
            index={index}
            entity={entity}
            label={m.target_label({ label })}
            badge={position ?? (duplicate ? index + 1 : undefined)}
            selected={selected.includes(id)}
            onChoose={() => onChoose(id)}
          />
        ) : (
          <button
            key={id}
            type="button"
            className="riftbound-game-button"
            aria-pressed={selected.includes(id)}
            onClick={() => onChoose(id)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
