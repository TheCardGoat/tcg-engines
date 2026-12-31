import { matchCardName } from "./match-card-text";
import { m } from "../../i18n/messages";
import { useMemo } from "react";
import { RiftboundCardFace as CardFace } from "./RiftboundCardFace";
import { projectGame, type Action, type GameState, type PlayerId } from "@tcg/riftbound-engine";
import { riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { projectRiftboundPractice } from "./practice-projection";
import { entityFor, riftboundPrintedEntity } from "./riftbound-entity";
import "./riftbound-action-summary.css";

function locationLabel(state: GameState, location: string, viewerId: PlayerId) {
  if (location === `${viewerId}:base`) return m.your_base();
  if (location === (viewerId === "p1" ? "p2:base" : "p1:base")) return m.opponent_base();
  const field = state.battlefields.find((item) => item.id === location);
  return field ? matchCardName(field.cardId) : m.chosen_location();
}

/** Authorized decision previews can include inspected cards that must remain off the board. */
export function riftboundDecisionEntities(
  state: GameState,
  viewerId: PlayerId = "p1",
): Map<string, SimulatorEntity> {
  const board = projectRiftboundPractice(state, viewerId);
  const entities = new Map<string, SimulatorEntity>();
  for (const card of Object.values(board.cards)) {
    if (card.face === "up") entities.set(card.id, entityFor(card, board));
  }
  for (const card of projectGame(state, viewerId).choiceCards ?? []) {
    if (!card) continue;
    const definition = getGameplayCard(card.cardId);
    const catalog = riftboundCardsByCanonicalId.get(card.cardId);
    if (catalog) {
      entities.set(card.id, riftboundPrintedEntity(catalog, card.id, card.owner));
      continue;
    }
    entities.set(card.id, {
      id: card.id,
      title: matchCardName(card.cardId, definition.name),
      subtitle: definition.kind,
      kind: "card",
      ownerId: card.owner,
      face: "public",
      states: [],
      traits: [...definition.domains, ...definition.tags],
      stats: [],
      imageAspectRatio: definition.kind === "battlefield" ? 1038 / 744 : 744 / 1039,
    });
  }
  return entities;
}

/** Reads only the viewer projection, even though practice retains authoritative state locally. */
export function RiftboundDecisionCard({
  board,
  id,
  detail,
  revealedEntity,
}: {
  board: RiftboundClientMatchStateV1;
  id: string;
  detail?: string;
  revealedEntity?: SimulatorEntity;
}) {
  const card = board.cards[id];
  const entity =
    revealedEntity ?? (card && card.face === "up" ? entityFor(card, board) : undefined);
  return (
    <div className="riftbound-decision-card">
      <div className="riftbound-decision-thumbnail" aria-hidden="true">
        {entity ? (
          <CardFace entity={entity} density="mini" as="div" fill fullImageChrome="edge-to-edge" />
        ) : (
          <span>?</span>
        )}
      </div>
      <div className="riftbound-decision-card-copy">
        <strong>{entity?.title ?? m.hidden_card()}</strong>
        {entity && detail && <small>{detail}</small>}
      </div>
    </div>
  );
}

export function RiftboundActionSummary({
  state,
  action,
  viewerId = "p1",
}: {
  state: GameState;
  action: Action;
  viewerId?: PlayerId;
}) {
  const board = useMemo(() => projectRiftboundPractice(state, viewerId), [state, viewerId]);
  const decisionEntities = useMemo(
    () => riftboundDecisionEntities(state, viewerId),
    [state, viewerId],
  );
  const groups: { label: string; ids: string[] }[] = [];
  const add = (label: string, ids: readonly string[]) => {
    if (ids.length) groups.push({ label, ids: [...ids] });
  };
  if ("card" in action) add(m.card(), [action.card]);
  if ("cards" in action)
    add(action.type === "move" ? m.moving_units() : m.selected_cards(), action.cards);
  if ("unit" in action) add(m.affected_unit(), [action.unit]);
  if ("targets" in action)
    action.targets?.forEach((ids, index) => add(m.targets_value1({ value1: index + 1 }), ids));
  if ("costs" in action)
    action.costs?.forEach((ids, index) => add(m.card_cost_value1({ value1: index + 1 }), ids));
  if ("order" in action && action.order) add(m.resolution_order(), action.order);
  if (action.type === "assignSplitDamage") add(m.damage_targets(), Object.keys(action.allocations));
  if (action.type === "orderTriggers") {
    for (const id of action.ids) {
      const trigger = state.triggers.find((item) => item.id === id);
      if (trigger) add(m.triggered_ability(), [trigger.source.id]);
    }
  }
  if (action.type === "chooseTargets" && state.prompt?.type === "targets") {
    add(m.ability_source(), [state.prompt.trigger.source.id]);
  }
  if (
    "replacement" in action &&
    state.prompt &&
    "options" in state.prompt &&
    (state.prompt.type === "damageReplacement" ||
      state.prompt.type === "harmReplacement" ||
      state.prompt.type === "deathReplacement")
  ) {
    const option = state.prompt.options.find((item) => item.id === action.replacement);
    if (option?.source)
      add(m.replacement_source(), [
        typeof option.source === "string" ? option.source : option.source.id,
      ]);
    if ("unit" in state.prompt) add(m.affected_unit(), [state.prompt.unit]);
  }
  if (action.type === "play") {
    action.showOff?.forEach((ids, index) =>
      add(m.show_off_value1_label({ value1: index + 1 }), ids),
    );
    Object.values(action.playDiscountPayments ?? {}).forEach((ids) =>
      add(m.exhaust_for_discount(), ids),
    );
  }
  if (action.type === "payEquip" && state.prompt?.type === "equipPayment") {
    add(m.gear(), [state.prompt.gear.id]);
    add(m.equip_to(), [state.prompt.unit.id]);
  }
  if (action.type === "payDeathReplacement" && state.prompt?.type === "replacementPayment") {
    add(m.replacement_source(), [state.prompt.source]);
    add(m.affected_unit(), [state.prompt.unit]);
  }
  if (
    (action.type === "keepChoices" || action.type === "remakeChoices") &&
    state.prompt?.type === "spellChoices"
  ) {
    const chainItem = state.prompt.chainItem;
    const item = state.chain.find((candidate) => candidate.id === chainItem);
    if (item) add(m.spell(), [item.source.id]);
  }
  const locations = [
    ...("location" in action && action.location ? [action.location] : []),
    ...("destination" in action ? [action.destination] : []),
    ...("destinations" in action ? (action.destinations ?? []) : []),
  ];
  if (!groups.length && !locations.length) return null;
  return (
    <section className="riftbound-action-summary" aria-label={m.decision_card_preview()}>
      {groups.map((group, index) => (
        <div key={`${group.label}:${index}`} className="riftbound-summary-group">
          <h4>{group.label}</h4>
          {group.ids.map((id, item) => (
            <RiftboundDecisionCard
              key={`${id}:${item}`}
              board={board}
              id={id}
              revealedEntity={decisionEntities.get(id)}
              detail={
                action.type === "assignSplitDamage"
                  ? m.value1_damage({ value1: action.allocations[id] ?? 0 })
                  : undefined
              }
            />
          ))}
        </div>
      ))}
      {!!locations.length && (
        <div className="riftbound-summary-location">
          <span>{m.destination()}</span>
          <strong>
            {locations.map((location) => locationLabel(state, location, viewerId)).join(" · ")}
          </strong>
        </div>
      )}
    </section>
  );
}
