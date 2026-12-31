import { cardMotionMs } from "@tcg/simulator-runtime/animation";
import { useRiftboundPresentation } from "./card-localization";
import { RIFTBOUND_RUNE_DECK_BACK } from "./card-backs";
import { RiftboundCardFace as CardFace } from "./RiftboundCardFace";
import { reportManualMotion } from "./manual-motion-diagnostics";
import { RiftboundAnnotations } from "./RiftboundAnnotations";
import type { CardGesture } from "./manual-interactions";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@mantine/hooks";
import { Button, Group, HoverCard, Popover, Stack, Text } from "@mantine/core";
import { PointerDroppable } from "@tcg/simulator-ui";
import {
  basicRuneDomain,
  type RiftboundClientMatchStateV1,
  type RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";
import { useSimulatorAudio } from "../../simulator/audio";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { orderedZoneCards } from "./arena-layout";

import { RiftboundCardTarget } from "./RiftboundCardTarget";
import type { RiftboundBoardInteraction } from "./automated-board-interactions";
import { actionStateDescription } from "./card-availability";
import { runeFeedback } from "./rune-feedback";
import "./riftbound-runes.css";
import { runeBaselineOffset, useRuneFlights } from "./RuneFlights";
import { RiftboundResourceWidget } from "./RiftboundResourceWidget";

export function RiftboundRuneArea({
  state,
  player,
  local,
  phone = false,
  openEdge = false,
  disabled,
  readOnly,
  animateReadOnly = false,
  selected,
  onSelect,
  onGesture,
  boardInteraction,
  onInspect,
  dispatch,
  audioManaged = false,
}: {
  state: RiftboundClientMatchStateV1;
  player: string;
  local: boolean;
  phone?: boolean;
  openEdge?: boolean;
  disabled: boolean;
  readOnly: boolean;
  animateReadOnly?: boolean;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onGesture?: CardGesture;
  boardInteraction?: RiftboundBoardInteraction;
  onInspect: (id: string) => void;
  dispatch: (action: RiftboundClientMatchActionInputV1) => void;
  audioManaged?: boolean;
}) {
  const { entityFor, cardName } = useRiftboundPresentation();
  const runes = orderedZoneCards(state, player, "runes");
  const deck = orderedZoneCards(state, player, "runeDeck");
  const [menu, setMenu] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const { settings } = useSimulatorSettings();
  const { playCue } = useSimulatorAudio();
  const previous = useRef(state);
  const deckRef = useRef<HTMLButtonElement>(null);
  const runeNodes = useRef(new Map<string, HTMLDivElement>());
  const registerRune = useCallback((node: HTMLDivElement | null) => {
    const id = node?.dataset.runeId;
    if (!node || !id) return;
    runeNodes.current.set(id, node);
    return () => {
      runeNodes.current.delete(id);
    };
  }, []);
  const feedback = runeFeedback(previous.current, state, player);
  const quiet = readOnly && !animateReadOnly;
  const active = !quiet && feedback.changed;
  const duration = reduced || quiet ? 0 : cardMotionMs("transfer", settings.animationSpeed) / 1000;
  // Preserve row membership when power is spent. New channels fill vacant slots.
  const [bankIds, setBankIds] = useState(() => runes.map((card) => card.id));
  const runeIds = runes.map((card) => card.id);
  const runeKey = runeIds.join("|");
  const slots = [...bankIds];
  for (const id of runeIds) {
    if (slots.includes(id)) continue;
    const vacant = slots.findIndex((old) => !runeIds.includes(old));
    if (vacant < 0) slots.push(id);
    else slots[vacant] = id;
  }
  useEffect(() => {
    setBankIds(slots);
  }, [runeKey]);
  const flights = useRuneFlights(state, player, duration, quiet, deckRef, runeNodes);
  useEffect(() => {
    previous.current = state;
    if (audioManaged || !active || document.hidden) return;
    for (const cue of feedback.cues) playCue(cue);
  }, [state, active, player, playCue, audioManaged]);
  useEffect(() => {
    setMenu(null);
  }, [disabled, player]);
  const act = (action: RiftboundClientMatchActionInputV1) => {
    if (!local || disabled) return;
    setMenu(null);
    onSelect(null);
    dispatch(action);
  };
  const prefix = local ? "Your" : "Opponent";
  const ready = runes.filter((card) => card.rotation % 180 === 0).length;
  // Twelve is the constructed rune-deck size, not a hard limit on fixture state.
  // Keep slots stable when runes recycle so remaining payment targets do not move.
  const standardBank = Math.max(slots.length, runes.length + deck.length) <= 12;
  const columns = standardBank
    ? Math.max(1, Math.min(6, slots.length))
    : Math.max(1, slots.length > 4 ? Math.ceil(slots.length / 2) : slots.length);
  // Share one domain face across equivalent basic runes. Each segment remains
  // a real card target, so dragging and payment always use the chosen instance.
  const groups = phone ? phoneRuneGroups(runes, state, boardInteraction, selected, openEdge) : [];
  const renderSlot = (id: string, index: number) => {
    const card = runes.find((rune) => rune.id === id);
    if (!card) return <div key={id} className="riftbound-rune-slot" aria-hidden="true" />;
    const publicCard = card.face === "up";
    const domain = publicCard ? basicRuneDomain(state.cardDefinitions[card.cardId]) : undefined;
    const name = publicCard ? (cardName(card.cardId, state) ?? "Rune") : "Hidden rune";
    const exhausted = card.rotation % 180 !== 0;
    return (
      <motion.div
        key={card.id}
        layout="position"
        layoutDependency={runeKey}
        className="riftbound-rune-slot"
        initial={false}
        style={{ opacity: flights.flying.has(card.id) ? 0 : 1 }}
        transition={{ duration }}
      >
        <Popover
          opened={menu === card.id}
          onChange={(open) => setMenu(open ? card.id : null)}
          withinPortal
          position={local ? "top" : "bottom"}
          shadow="md"
        >
          <Popover.Target>
            <div className="riftbound-rune-anchor" data-rune-id={card.id} ref={registerRune}>
              <HoverCard
                openDelay={450}
                position={local ? "top" : "bottom"}
                withinPortal
                width={210}
                disabled={phone || !publicCard || menu === card.id}
              >
                <HoverCard.Target>
                  <div>
                    <RiftboundCardTarget
                      id={`card:${card.id}`}
                      inspectable={publicCard}
                      onInspectHold={phone && publicCard ? () => onInspect(card.id) : undefined}
                      disabled={
                        phone && boardInteraction
                          ? !boardInteraction.canDrag(card.id)
                          : disabled || !local
                      }
                      transformBehavior="overlay-only"
                      className="riftbound-rune-hit"
                      data-action-state={boardInteraction?.actionState(card.id)}
                      aria-description={actionStateDescription(
                        boardInteraction?.actionState(card.id),
                      )}
                      aria-label={`${prefix} ${name} ${index + 1}, ${exhausted ? "exhausted" : "ready"}`}
                      onClick={(event) => {
                        if (onGesture && !event.altKey) {
                          onGesture(card.id, event);
                          return;
                        }
                        if (event.shiftKey && local && !disabled)
                          onSelect(selected === card.id ? null : card.id);
                        else if (!local || disabled) {
                          if (publicCard) onInspect(card.id);
                        } else setMenu(menu === card.id ? null : card.id);
                      }}
                      onDoubleClick={() => publicCard && onInspect(card.id)}
                      onContextMenu={(event) => {
                        event.preventDefault();
                        if (onGesture && !event.altKey) onGesture(card.id, event, true);
                        else if (publicCard) onInspect(card.id);
                      }}
                      onKeyDownCapture={(event) => {
                        if (event.key === "Escape") setMenu(null);
                        if (event.key === "Enter") {
                          event.preventDefault();
                          event.stopPropagation();
                          if (boardInteraction && !event.shiftKey) {
                            if (!boardInteraction.onCard(card.id) && publicCard) onInspect(card.id);
                          } else if (event.shiftKey || disabled || !local) {
                            if (publicCard) onInspect(card.id);
                          } else setMenu(menu === card.id ? null : card.id);
                        }
                      }}
                    >
                      {({ isDragging }) => (
                        <motion.div
                          className="riftbound-rune-face"
                          onAnimationStart={() => {
                            if (duration > 0) reportManualMotion(card.id, "rune-pose", "started");
                          }}
                          onAnimationComplete={() => {
                            if (duration > 0) reportManualMotion(card.id, "rune-pose", "settled");
                          }}
                          initial={false}
                          animate={{
                            rotate: card.rotation,
                            y: runeBaselineOffset(card.rotation),
                            opacity: isDragging || (phone && domain) ? 0 : 1,
                          }}
                          transition={{ duration }}
                        >
                          <RiftboundAnnotations card={card} concealed={!publicCard} />
                          <CardFace
                            entity={entityFor(card, state, publicCard)}
                            fill
                            as="div"
                            fullImageChrome="edge-to-edge"
                            selected={selected === card.id}
                          />
                        </motion.div>
                      )}
                    </RiftboundCardTarget>
                  </div>
                </HoverCard.Target>
                <HoverCard.Dropdown
                  className="riftbound-rune-preview"
                  style={{ pointerEvents: "none" }}
                >
                  <CardFace
                    entity={entityFor(card, state, publicCard)}
                    as="div"
                    fill
                    fullImageChrome="edge-to-edge"
                  />
                </HoverCard.Dropdown>
              </HoverCard>
            </div>
          </Popover.Target>
          <Popover.Dropdown className="riftbound-rune-menu">
            <Stack gap="xs">
              <Text size="sm" fw={600}>
                {name}
              </Text>
              {domain && (
                <>
                  <Button
                    size="sm"
                    disabled={disabled || exhausted}
                    onClick={() => act({ type: "use_rune", cardId: card.id, resource: "energy" })}
                  >
                    Exhaust · +1 Energy
                  </Button>
                  <Button
                    size="sm"
                    variant="light"
                    disabled={disabled}
                    onClick={() => act({ type: "use_rune", cardId: card.id, resource: "power" })}
                  >
                    Recycle · +1 {domain} Power
                  </Button>
                </>
              )}
              <Button
                size="compact-sm"
                variant="subtle"
                disabled={disabled}
                onClick={() =>
                  act({
                    type: "rotate",
                    cardId: card.id,
                    rotation: exhausted ? 0 : 90,
                  })
                }
              >
                {exhausted ? "Ready rune" : "Exhaust without adding"}
              </Button>
              <Button
                size="compact-sm"
                variant="subtle"
                disabled={!publicCard}
                onClick={() => {
                  setMenu(null);
                  onInspect(card.id);
                }}
              >
                Inspect rune
              </Button>
            </Stack>
          </Popover.Dropdown>
        </Popover>
      </motion.div>
    );
  };
  const bankStyle: CSSProperties & { "--rune-columns": number } = {
    "--rune-columns": phone
      ? Math.max(1, local && groups.length > 3 ? Math.ceil(groups.length / 2) : groups.length)
      : columns,
  };
  return (
    <section
      className={`riftbound-rune-area ${local ? "is-local" : "is-rival"}`}
      aria-label={`${prefix} rune area`}
      data-domains={openEdge ? groups.length : undefined}
      data-rune-layout={standardBank ? "standard" : "overflow"}
      style={{ "--rune-rows": Math.max(1, Math.ceil(slots.length / columns)) } as CSSProperties}
    >
      <div className="riftbound-rune-row">
        <PointerDroppable
          id={`zone:${player}:runeDeck`}
          disabled={!local || disabled}
          className="riftbound-rune-deck-target"
        >
          {({ isOver }) => (
            <Popover
              opened={menu === "deck"}
              onChange={(open) => setMenu(open ? "deck" : null)}
              position={local ? "top-start" : "bottom-end"}
              withinPortal
              shadow="md"
            >
              <Popover.Target>
                <button
                  type="button"
                  ref={deckRef}
                  className="riftbound-rune-deck"
                  data-riftbound-pile={`${player}:runeDeck`}
                  data-empty={!deck.length || undefined}
                  data-over={isOver || undefined}
                  aria-label={`${prefix} rune deck, ${deck.length} runes${local ? ", channel options" : ""}`}
                  title="Rune deck"
                  disabled={!local || disabled}
                  onClick={(event) =>
                    onGesture && !event.altKey && deck.at(-1)
                      ? onGesture(deck.at(-1)!.id, event)
                      : setMenu(menu === "deck" ? null : "deck")
                  }
                  onContextMenu={(event) => {
                    event.preventDefault();
                    if (onGesture && deck.at(-1)) onGesture(deck.at(-1)!.id, event, true);
                    else setMenu("deck");
                  }}
                >
                  <motion.img
                    src={RIFTBOUND_RUNE_DECK_BACK}
                    alt=""
                    initial={false}
                    animate={
                      active && feedback.shuffled && duration > 0
                        ? { x: [0, -5, 5, -3, 0], rotate: [0, -4, 4, 0] }
                        : { x: 0, rotate: 0 }
                    }
                    transition={{ duration }}
                  />
                  <span>{deck.length}</span>
                </button>
              </Popover.Target>
              <Popover.Dropdown className="riftbound-rune-menu">
                <Stack gap="xs">
                  <Text size="sm" fw={600}>
                    Channel runes
                  </Text>
                  <Text size="xs" c="dimmed" maw={230}>
                    From the top of your rune deck. Use when your turn or a card instructs you.
                  </Text>
                  <Group gap="xs">
                    {[1, 2, 3].map((count) => (
                      <Button
                        key={count}
                        size="compact-sm"
                        disabled={!deck.length || disabled}
                        onClick={() => act({ type: "channel_runes", count })}
                      >
                        Channel {count}
                      </Button>
                    ))}
                  </Group>
                  <Group gap="xs">
                    {[1, 2].map((count) => (
                      <Button
                        key={count}
                        variant="subtle"
                        size="compact-sm"
                        disabled={!deck.length || disabled}
                        onClick={() => act({ type: "channel_runes", count, exhausted: true })}
                      >
                        Channel {count} exhausted
                      </Button>
                    ))}
                  </Group>
                  <Button
                    variant="subtle"
                    size="compact-sm"
                    disabled={disabled || deck.length < 2}
                    onClick={() => {
                      const order = deck.map((card) => card.id);
                      for (let i = order.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [order[i], order[j]] = [order[j]!, order[i]!];
                      }
                      act({ type: "shuffle", ownerId: player, zone: "runeDeck", order });
                    }}
                  >
                    Shuffle rune deck
                  </Button>
                  <Button
                    variant="subtle"
                    size="compact-sm"
                    disabled={disabled || ready === runes.length}
                    onClick={() => act({ type: "ready_runes" })}
                  >
                    Ready all runes
                  </Button>
                </Stack>
              </Popover.Dropdown>
            </Popover>
          )}
        </PointerDroppable>
        <div className="riftbound-rune-pool">
          <PointerDroppable
            id={`zone:${player}:runes`}
            disabled={!local || disabled}
            className="riftbound-rune-bank-target"
          >
            {({ isOver }) => (
              <div
                className="riftbound-rune-bank"
                style={bankStyle}
                data-double={(phone && local && groups.length > 3) || undefined}
                data-over={isOver || undefined}
                role="group"
                aria-label={`${prefix} runes, ${ready} ready, ${runes.length - ready} exhausted`}
              >
                {phone
                  ? groups.map(({ ids, domain, exhausted, readyCount }) =>
                      domain ? (
                        <div
                          key={ids[0]}
                          className="riftbound-rune-group"
                          data-double-digits={(openEdge && ids.length >= 10) || undefined}
                          data-exhausted={(!openEdge && exhausted) || undefined}
                        >
                          {ids.map((id) => renderSlot(id, slots.indexOf(id)))}
                          <span aria-hidden="true">
                            <img
                              src={`https://cdn.tcg.online/public/riftbound/simulator/domains/${domain.toLowerCase()}.svg`}
                              alt=""
                            />
                            {openEdge && <b>{readyCount}/</b>}
                            {ids.length}
                          </span>
                        </div>
                      ) : (
                        ids.map((id) => renderSlot(id, slots.indexOf(id)))
                      ),
                    )
                  : slots.map(renderSlot)}
                {!runes.length && (
                  <span className="riftbound-rune-empty" aria-label="No channeled runes" />
                )}
              </div>
            )}
          </PointerDroppable>
          <RiftboundResourceWidget
            compactDomains={
              openEdge && groups.length > 0
                ? groups.flatMap(({ domain }) => (domain ? [domain] : []))
                : undefined
            }
            state={state}
            player={player}
            local={local}
            disabled={disabled || readOnly}
            opened={menu === "pool"}
            onChange={(open) => setMenu(open ? "pool" : null)}
            dispatch={dispatch}
            duration={duration}
            paymentPreference={boardInteraction?.paymentPreference}
          />
        </div>
      </div>
      {flights.layer}
    </section>
  );
}

function phoneRuneGroups(
  runes: ReturnType<typeof orderedZoneCards>,
  state: RiftboundClientMatchStateV1,
  interaction: RiftboundBoardInteraction | undefined,
  selected: string | null,
  openEdge: boolean,
) {
  const groups = new Map<
    string,
    { domain?: string; exhausted: boolean; readyCount: number; ids: string[] }
  >();
  for (const card of runes) {
    const domain =
      card.face === "up" ? basicRuneDomain(state.cardDefinitions[card.cardId]) : undefined;
    const exhausted = card.rotation % 180 !== 0;
    const distinct =
      selected === card.id ||
      interaction?.candidateIds.has(card.id) ||
      interaction?.selectedIds.has(card.id);
    const key =
      openEdge && domain
        ? domain
        : domain && !distinct
          ? [
              card.cardId,
              domain,
              exhausted,
              interaction?.actionState(card.id),
              interaction?.canDrag(card.id),
            ].join(":")
          : card.id;
    const group = groups.get(key);
    if (group) {
      group.ids.push(card.id);
      if (!exhausted) group.readyCount++;
    } else groups.set(key, { domain, exhausted, readyCount: exhausted ? 0 : 1, ids: [card.id] });
  }
  return [...groups.values()];
}
