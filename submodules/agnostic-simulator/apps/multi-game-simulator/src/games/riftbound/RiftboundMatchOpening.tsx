import { cardMotionMs, normalMotionScale } from "@tcg/simulator-runtime/animation";
import { RiftboundCardFace } from "./RiftboundCardFace";
import { riftboundPrintedEntity } from "./riftbound-entity";
import { matchCardName } from "./match-card-text";
import { m } from "../../i18n/messages";
import { useOpeningDelay } from "./opening-timing";
import { motion, usePresence } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "@mantine/hooks";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { Button, Group, Text } from "@mantine/core";
import { riftboundCardsByCanonicalId, resolveRiftboundCardText } from "@tcg/riftbound-cards";
import { useRiftboundPresentation } from "./card-localization";
import { RiftboundRulesText } from "./RiftboundRulesText";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Action, GameState } from "@tcg/riftbound-engine";
import { openingCardIndex, type OpeningCard } from "@tcg/simulator-presentation/opening";
import { TargetModal } from "@tcg/simulator-presentation/target-modal";
import { useSimulatorAudio } from "../../simulator/audio";
import { riftboundTextureUrl } from "./card-art";
import "./riftbound-match-opening.css";

export function openingCard(id: string, instanceId = id): OpeningCard {
  const catalog = riftboundCardsByCanonicalId.get(id);
  const image = catalog?.printings[0]?.imageUrl;
  return {
    id: instanceId,
    name: matchCardName(id),
    renderFace: catalog
      ? () => (
          <RiftboundCardFace
            entity={riftboundPrintedEntity(catalog, instanceId)}
            as="div"
            embedded
            fill
            fullImageChrome="edge-to-edge"
          />
        )
      : undefined,
    imageUrl: image ? riftboundTextureUrl(image) : "",
  };
}

/** Same focused picker used by Alpha Clash. No hand is mounted during battlefield selection. */
export function RiftboundOpeningBattlefields({
  fields,
  selected,
  onSelect,
  onConfirm,
  onRandom,
  onConfigure,
  match,
}: {
  fields: readonly string[];
  selected?: string;
  onSelect: (id: string) => void;
  onConfirm: () => void;
  onRandom: () => void;
  onConfigure?: () => void;
  match: boolean;
}) {
  const { locale } = useRiftboundPresentation();
  const [present, safeToRemove] = usePresence();
  const { settings } = useSimulatorSettings();
  const reduced = useReducedMotion() || settings.animationSpeed === "off";
  // Keep the portal mounted long enough for the shared modal's exit fade.
  useOpeningDelay(
    present ? undefined : reduced ? 0 : cardMotionMs("panel", settings.animationSpeed),
    "battlefield-exit",
    () => safeToRemove?.(),
  );
  const fieldTexts = fields.map((id) => {
    const card = getGameplayCard(id);
    return {
      id,
      text: resolveRiftboundCardText(id, locale, {
        name: card.name,
        rulesTextPlain: card.rulesText,
      }),
    };
  });
  return (
    <div className="riftbound-match-opening">
      <TargetModal
        opened={present}
        reducedMotion={!!reduced}
        presentation="focus"
        className={`riftbound-battlefield-opening${reduced ? " has-reduced-motion" : ""}`}
        backdrop={{ opacity: 0.38, blur: 8 }}
        title={m.choose_your_battlefield()}
        description={
          match
            ? m.choose_one_of_your_remaining_battlefields_both_players_reveal_their()
            : m.choose_one_battlefield_to_bring_into_this_game()
        }
        summary=""
        cards={fields.map((id) => {
          const card = openingCard(id);
          return { ...card, id, label: card.name, aspectRatio: 1039 / 744 };
        })}
        mode="select"
        selectedIds={new Set(selected ? [selected] : [])}
        onCard={(card) => onSelect(card.id)}
        onClose={onRandom}
        closeLabel={match ? m.back_to_practice_setup() : m.use_random_battlefields()}
        footer={
          <>
            <div className="riftbound-battlefield-details" aria-live="polite" aria-atomic="true">
              {fieldTexts.map(({ id, text }) => (
                <section
                  key={id}
                  className="riftbound-selected-battlefield"
                  data-visible={id === selected || undefined}
                  aria-hidden={id !== selected}
                >
                  <strong>{text.name}</strong>
                  <p>
                    <RiftboundRulesText
                      text={[text.rulesTextPlain, text.effectTextPlain].filter(Boolean).join("\n")}
                      locale={locale}
                    />
                  </p>
                </section>
              ))}
            </div>
            <Group>
              {onConfigure && (
                <Button variant="default" onClick={onConfigure}>
                  {m.configure_match()}
                </Button>
              )}
              <Button data-primary color="yellow" disabled={!selected} onClick={onConfirm}>
                {m.confirm_battlefield()}
              </Button>
            </Group>
          </>
        }
      />
    </div>
  );
}

export interface RiftboundOpeningSelection {
  readonly selectedIds: ReadonlySet<string>;
  readonly enabled: boolean;
  readonly onToggle: (id: string) => void;
}

export type OpeningStage = "arrive" | "identities" | "dock" | "deal" | "hand" | "wait" | "settle";

/** Presentation only: keep the native tabletop mounted and use its existing card-flight layer. */
export function openingUndealtBoard(board: RiftboundClientMatchStateV1, hideChampions = false) {
  const next = { ...board, cards: { ...board.cards }, zoneOrder: { ...board.zoneOrder } };
  if (hideChampions) {
    for (const card of Object.values(next.cards)) {
      if (card.zone === "champion") delete next.cards[card.id];
    }
    for (const player of board.players) next.zoneOrder[`${player}:champion`] = [];
  }
  for (const player of board.players) {
    const hand = Object.values(board.cards).filter(
      (card) => card.ownerId === player && card.zone === "hand",
    );
    next.zoneOrder[`${player}:hand`] = [];
    next.zoneOrder[`${player}:deck`] = [
      ...(board.zoneOrder?.[`${player}:deck`] ?? []),
      ...hand.map((card) => card.id),
    ];
    for (const card of hand) next.cards[card.id] = { ...card, zone: "deck", face: "down" };
  }
  return next;
}

export function useRiftboundOpening({
  state,
  viewerId = "p1",
  board,
  generation,
  active,
  busy,
  onMulligan,
  captureDeal,
  onComplete,
  error,
  onRetry,
}: {
  state: GameState;
  viewerId?: "p1" | "p2";
  board: RiftboundClientMatchStateV1;
  generation: number;
  active: boolean;
  busy: boolean;
  onMulligan: (action: Action) => boolean;
  captureDeal: () => void;
  onComplete: () => void;
  error?: string | null;
  onRetry: () => void;
}) {
  const [stage, setStage] = useState<OpeningStage>("arrive");
  const [selected, setSelected] = useState<string[]>([]);
  const [replacement, setReplacement] = useState<{
    hand: string[];
    slots: number[];
    arrivals?: string[];
  } | null>(null);
  const previous = useRef(generation);
  useLayoutEffect(() => {
    if (previous.current !== generation) {
      previous.current = generation;
      setStage("arrive");
      setSelected([]);
      setReplacement(null);
    }
  }, [generation]);
  const { settings } = useSimulatorSettings();
  const reduced = useReducedMotion() || settings.animationSpeed === "off";
  const { playCue } = useSimulatorAudio();
  const scale = normalMotionScale(settings.animationSpeed);
  useOpeningDelay(
    active && !error && ["arrive", "identities", "dock", "deal", "settle"].includes(stage)
      ? reduced
        ? 0
        : stage === "arrive"
          ? 120 * scale
          : stage === "identities"
            ? 1000 * scale
            : stage === "dock"
              ? 550 * scale
              : stage === "deal"
                ? 850 * scale
                : 650 * scale
      : undefined,
    stage,
    () => {
      if (stage === "arrive") setStage("identities");
      else if (stage === "identities") setStage("dock");
      else if (stage === "dock") {
        captureDeal();
        playCue("card.draw");
        setStage("deal");
      } else if (stage === "deal") setStage(state.priority === viewerId ? "hand" : "wait");
      else if (stage === "settle") onComplete();
    },
  );
  useEffect(() => {
    if (!active || stage !== "wait" || busy || error) return;
    if (state.phase !== "mulligan") setStage("settle");
    else if (state.priority === viewerId) setStage("hand");
  }, [active, stage, state.phase, state.priority, busy, error, viewerId]);
  // Capture the replacement identities before children commit their flight
  // snapshot. A later effect would create another board and cancel that flight.
  if (replacement && !replacement.arrivals) {
    const arrivals = (board.zoneOrder[`${viewerId}:hand`] ?? []).filter(
      (id) => !replacement.hand.includes(id),
    );
    if (arrivals.length >= replacement.slots.length)
      setReplacement({ ...replacement, arrivals: arrivals.slice(0, replacement.slots.length) });
  }
  const hiding = active && ["arrive", "identities", "dock"].includes(stage);
  const displayBoard = useMemo(() => {
    if (hiding) return openingUndealtBoard(board);
    if (!replacement) return board;
    const current = board.zoneOrder[`${viewerId}:hand`] ?? [];
    const arrivals = replacement.arrivals ?? current.filter((id) => !replacement.hand.includes(id));
    if (arrivals.length < replacement.slots.length) return board;
    const pool = [...replacement.hand, ...arrivals];
    // Use the same stable replacement slots as Alpha Clash's opening scene.
    const order = replacement.hand.map(
      (_, slot) =>
        pool[
          openingCardIndex(slot, replacement.slots, true, replacement.hand.length, pool.length)
        ]!,
    );
    return {
      ...board,
      zoneOrder: {
        ...board.zoneOrder,
        [`${viewerId}:hand`]: [
          ...order.filter((id) => current.includes(id)),
          ...current.filter((id) => !order.includes(id)),
        ],
      },
    };
  }, [hiding, board, replacement, viewerId]);
  const selection: RiftboundOpeningSelection | undefined =
    active && !hiding && stage !== "settle"
      ? {
          selectedIds: new Set(selected),
          enabled: stage === "hand" && !busy && !error && state.priority === viewerId,
          onToggle: (id) => {
            if (
              stage !== "hand" ||
              busy ||
              error ||
              state.priority !== viewerId ||
              !state.players[viewerId].hand.includes(id)
            )
              return;
            setSelected((current) =>
              current.includes(id)
                ? current.filter((card) => card !== id)
                : current.length < 2
                  ? [...current, id]
                  : current,
            );
          },
        }
      : undefined;
  const title =
    stage === "arrive" || stage === "identities"
      ? m.champions_revealed()
      : stage === "hand"
        ? m.your_opening_hand()
        : stage === "wait"
          ? busy
            ? m.preparing_your_hand()
            : m.bot_is_choosing_its_hand()
          : stage === "settle"
            ? state.turnPlayer === viewerId
              ? m.your_turn()
              : m.bot_turn()
            : m.drawing_opening_hands();
  const overlay: ReactNode = active ? (
    <motion.div
      key="native-opening"
      className="riftbound-native-opening-hud"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : cardMotionMs("panel", settings.animationSpeed) / 1000 }}
    >
      <header role="status">
        <motion.h1
          key={title}
          initial={{ opacity: 0, y: reduced ? 0 : 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reduced ? 0 : cardMotionMs("panel", settings.animationSpeed) / 1000,
          }}
        >
          {title}
        </motion.h1>
        <p className="riftbound-opening-instruction">
          <span>
            {state.firstPlayer === viewerId ? m.you_play_first() : m.opponent_plays_first()}
          </span>
        </p>
      </header>
      <footer>
        {stage === "hand" && (
          <>
            <div
              className="riftbound-mulligan-slots"
              role="group"
              aria-label={m.replacement_slots()}
            >
              <strong>{m.replace_up_to_2()}</strong>
              {[0, 1].map((index) => {
                const id = selected[index];
                if (!id)
                  return (
                    <span key={index} aria-label={m.empty_slot_value1({ value1: index + 1 })}>
                      {index + 1}
                    </span>
                  );
                const card = openingCard(state.cards[id]!.cardId, id);
                return (
                  <button
                    key={index}
                    type="button"
                    aria-label={m.keep_name({ name: card.name })}
                    title={m.keep_name({ name: card.name })}
                    onClick={() => selection?.onToggle(id)}
                  >
                    {card.renderFace?.()} <span>×</span>
                  </button>
                );
              })}
            </div>
            {selected.length > 1 && (
              <Button variant="default" onClick={() => setSelected([])}>
                {m.clear_selection()}
              </Button>
            )}
            <Button
              data-primary
              aria-live="polite"
              disabled={!selection?.enabled}
              onClick={() => {
                if (!selection?.enabled) return;
                const hand = [...state.players[viewerId].hand];
                if (onMulligan({ type: "mulligan", cards: selected })) {
                  if (selected.length)
                    setReplacement({
                      hand,
                      slots: hand.flatMap((id, slot) => (selected.includes(id) ? [slot] : [])),
                    });
                  setStage("wait");
                }
              }}
            >
              {selected.length
                ? m.replace_length_value2({
                    length: selected.length,
                    value2: selected.length === 1 ? m.card_singular() : m.card_plural(),
                  })
                : m.keep_opening_hand()}
            </Button>
          </>
        )}
        {error && (
          <>
            <Text c="red" role="alert">
              {error}
            </Text>
            <Button onClick={onRetry}>{m.retry()}</Button>
          </>
        )}
      </footer>
    </motion.div>
  ) : null;
  return {
    board: displayBoard,
    selection,
    overlay,
    stage: active ? stage : undefined,
    botReady: !active || stage === "wait",
  };
}
