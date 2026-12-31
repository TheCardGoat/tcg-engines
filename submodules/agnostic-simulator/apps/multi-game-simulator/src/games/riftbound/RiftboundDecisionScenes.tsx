import { matchCardName } from "./match-card-text";
import { m } from "../../i18n/messages";
import { useMemo, useState } from "react";
import { Button, Group, Text } from "@mantine/core";
import { RiftboundOpeningHandPicker } from "./RiftboundOpeningHandPicker";
import { effectiveMight, type Action, type GameState, type PlayerId } from "@tcg/riftbound-engine";
import { RiftboundDecisionCard } from "./RiftboundActionSummary";
import { projectRiftboundPractice } from "./practice-projection";
import { entityFor } from "./riftbound-entity";
import "./riftbound-decision-scenes.css";

type SceneProps = { viewerId?: PlayerId; state: GameState; onDraft: (action: Action) => void };

/** Mount with a revision key: selection belongs to one opening hand only. */
export function RiftboundMulliganScene({ state, onDraft, viewerId = "p1" }: SceneProps) {
  const board = useMemo(() => projectRiftboundPractice(state, viewerId), [state, viewerId]);
  const cards = state.players[viewerId].hand.flatMap((id) => {
    const card = board.cards[id];
    return card ? [entityFor(card, board)] : [];
  });
  if (state.phase !== "mulligan" || state.priority !== viewerId) return null;
  return (
    <section className="riftbound-decision-scene" aria-label={m.opening_hand()}>
      <header className="riftbound-decision-heading">
        <strong>{m.opening_hand()}</strong>
      </header>
      <Text size="xs" c="dimmed">
        {m.select_up_to_two_cards_to_replace()}
      </Text>
      <RiftboundOpeningHandPicker
        cards={cards}
        columns={2}
        compact
        onConfirm={(cards) => onDraft({ type: "mulligan", cards })}
      />
    </section>
  );
}

/** Combat allocation follows the engine's target order; no client-side damage arithmetic. */
export function RiftboundDamageOrderScene({
  state,
  onDraft,
  actions = [],
  viewerId = "p1",
}: SceneProps & { actions?: readonly Action[] }) {
  const targets = state.prompt?.type === "damage" ? state.prompt.targets : [];
  const [order, setOrder] = useState(() => [
    ...(actions.find((action) => action.type === "assignDamage")?.order ?? targets),
  ]);
  const board = useMemo(() => projectRiftboundPractice(state, viewerId), [state, viewerId]);
  if (state.prompt?.type !== "damage" || state.prompt.player !== viewerId) return null;
  const move = (index: number, offset: number) =>
    setOrder((current) => {
      const next = [...current];
      const from = next[index];
      const to = next[index + offset];
      if (from === undefined || to === undefined) return current;
      next[index] = to;
      next[index + offset] = from;
      return next;
    });
  return (
    <section className="riftbound-decision-scene" aria-label={m.combat_damage_order()}>
      <header className="riftbound-decision-heading">
        <strong>{m.assign_combat_damage()}</strong>
        <span>
          {state.prompt.amount} {m.damage()}
        </span>
      </header>
      <Text size="xs" c="dimmed">
        {m.units_receive_damage_in_this_order()}
      </Text>
      <ol className="riftbound-damage-order">
        {order.map((id, index) => {
          const card = state.cards[id];
          const visible = board.cards[id];
          const name = visible?.face === "up" ? entityFor(visible, board).title : m.unit();
          return (
            <li key={id}>
              <span className="riftbound-order-number">{index + 1}</span>
              <RiftboundDecisionCard
                board={board}
                id={id}
                detail={
                  card
                    ? m.value1_might_damage_damage_marked({
                        value1: effectiveMight(state, card),
                        damage: card.damage,
                      })
                    : undefined
                }
              />
              <Group gap={2} wrap="nowrap">
                <Button
                  variant="subtle"
                  size="compact-sm"
                  disabled={index === 0}
                  aria-label={m.move_name_earlier({ name })}
                  onClick={() => move(index, -1)}
                >
                  ↑
                </Button>
                <Button
                  variant="subtle"
                  size="compact-sm"
                  disabled={index === order.length - 1}
                  aria-label={m.move_name_later({ name })}
                  onClick={() => move(index, 1)}
                >
                  ↓
                </Button>
              </Group>
            </li>
          );
        })}
      </ol>
      <Button fullWidth onClick={() => onDraft({ type: "assignDamage", order })}>
        {m.review_damage_order()}
      </Button>
    </section>
  );
}

export function RiftboundPriorityScene({
  state,
  actions = [],
  onDraft,
  viewerId = "p1",
}: {
  state: GameState;
  viewerId?: PlayerId;
  actions?: readonly Action[];
  onDraft?: (action: Action) => void;
}) {
  if (!state.showdown && !state.chain.length) return null;
  const field = state.battlefields.find((candidate) => candidate.id === state.showdown?.location);
  const pass = actions.find((action) => action.type === "pass");
  return (
    <section
      className="riftbound-decision-scene riftbound-priority-scene"
      aria-label={m.showdown_and_chain()}
    >
      <header className="riftbound-decision-heading">
        <strong>{state.showdown ? m.showdown() : m.response_window()}</strong>
        <span>
          {state.prompt
            ? state.prompt.player === viewerId
              ? m.your_decision()
              : m.opponent_decision()
            : state.priority === viewerId
              ? m.your_priority()
              : m.opponent_priority()}
        </span>
      </header>
      {field && <Text size="sm">{matchCardName(field.cardId)}</Text>}
      {state.showdown && (
        <Text size="xs" c="dimmed">
          {state.showdown.attacker === viewerId ? m.you_attack() : m.you_defend()}
          {state.showdown.closed ? " · Resolving combat" : " · Responses open"}
          {state.showdown.focus
            ? ` · ${state.showdown.focus === viewerId ? m.your() : m.opponent()} focus`
            : ""}
        </Text>
      )}
      {!!state.chain.length && (
        <ol className="riftbound-chain-order" aria-label={m.chain_next_to_resolve_first()}>
          {[...state.chain].reverse().map((item, index) => (
            <li key={item.id}>
              <span>{index === 0 ? m.next() : index + 1}</span>
              <strong>{matchCardName(item.source.cardId)}</strong>
              <small>{item.controller === viewerId ? m.you() : m.opponent()}</small>
            </li>
          ))}
        </ol>
      )}
      {pass && onDraft && (
        <Button fullWidth variant="light" onClick={() => onDraft(pass)}>
          {state.chain.length
            ? m.pass_priority()
            : state.showdown?.combat && state.showdown.passes === 1
              ? m.pass_focus_proceed_to_damage()
              : m.pass_focus()}
        </Button>
      )}
    </section>
  );
}
