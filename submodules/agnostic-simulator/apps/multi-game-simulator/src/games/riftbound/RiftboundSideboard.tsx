import { matchCardName } from "./match-card-text";
import { m } from "../../i18n/messages";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Button, FocusTrap, Modal, NativeSelect } from "@mantine/core";
import {
  IconEye,
  IconCategory,
  IconSortAscendingNumbers,
  IconSortDescendingNumbers,
  IconArrowLeft,
  IconArrowRight,
  IconClock,
  IconCards,
  IconCheck,
  IconAlertTriangle,
} from "@tabler/icons-react";
import { getRiftboundCardName, riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  deckIssues,
  type DeckList,
  type MatchAction,
  type MatchState,
} from "@tcg/riftbound-engine";
import "./riftbound-sideboard.css";
import { RiftboundPreparationCards } from "./RiftboundPreparationCards";
import { RiftboundRulesText } from "./RiftboundRulesText";
import { RiftboundDeckStats } from "./RiftboundDeckStats";

function grouped(ids: readonly string[]) {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].sort(([a], [b]) => a.localeCompare(b));
}
function cardGroup(id: string) {
  const type = riftboundCardsByCanonicalId.get(id)?.cardType.toLowerCase() ?? "";
  return type.includes("unit")
    ? m.units()
    : type.includes("spell")
      ? m.spells()
      : type.includes("gear")
        ? m.gear()
        : m.other();
}
const imageFor = (id: string) => riftboundCardsByCanonicalId.get(id)?.printings[0]?.imageUrl;

/** The same champion choices must be available before deciding to skip preparation. */
export function riftboundPreparationChampions(
  deck: DeckList,
  getCard: (id: string) => { champion?: boolean; tags: readonly string[] } = getGameplayCard,
) {
  const legendTags = getCard(deck.legend).tags;
  return [...new Set([deck.champion, ...deck.main, ...(deck.sideboard ?? [])])].filter((id) => {
    const card = getCard(id);
    return card.champion && card.tags.some((tag) => legendTags.includes(tag));
  });
}

/** Keep deck changes private until the preparation host accepts the complete draft. */
export function RiftboundSideboard({
  deck,
  series,
  onPrepare,
  error,
  format,
  deadlineAt,
  serverTime,
  gameNumber,
  getCard = getGameplayCard,
  validateDraft,
  onConfirm,
  disabled = false,
  editable = true,
  controls,
  instruction,
  cinematic = false,
}: {
  deck: DeckList;
  series?: MatchState;
  onPrepare?: (action: MatchAction) => boolean;
  onConfirm?: (deck: DeckList) => void;
  getCard?: (id: string) => { name: string; champion?: boolean; tags: readonly string[] };
  validateDraft?: (deck: DeckList) => string[];
  disabled?: boolean;
  editable?: boolean;
  controls?: ReactNode;
  instruction?: string;
  cinematic?: boolean;
  error: string | null;
  format?: "standard";
  /** Absolute authoritative deadline. Untimed practice displays elapsed time instead. */
  deadlineAt?: number;
  serverTime?: number;
  gameNumber?: number;
}) {
  const cardGroups = [m.units(), m.spells(), m.gear(), m.other()] as const;
  const [pileOptions, setPileOptions] = useState({
    main: { grouped: true, descending: false },
    sideboard: { grouped: true, descending: false },
  });
  const [showStats, setShowStats] = useState(false);
  const [draft, setDraft] = useState(() => structuredClone(deck));
  const [choosingChampion, setChoosingChampion] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [preview, setPreview] = useState<string>();
  const [clock, setClock] = useState(0);
  const anchor = useRef({ received: Date.now(), serverTime });
  if (anchor.current.serverTime !== serverTime)
    anchor.current = { received: Date.now(), serverTime };
  const started = useRef(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now() - started.current), 250);
    return () => window.clearInterval(timer);
  }, []);
  const now = started.current + clock;
  const remaining =
    deadlineAt === undefined
      ? undefined
      : Math.max(
          0,
          deadlineAt - ((serverTime ?? anchor.current.received) + now - anchor.current.received),
        );
  const expired = remaining === 0;
  const seconds = Math.max(
    0,
    remaining === undefined ? Math.floor(clock / 1000) : Math.ceil(remaining / 1000),
  );
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const sideboard = draft.sideboard ?? [];
  const difference = draft.main.length - deck.main.length;
  const issues = [
    ...new Set([
      ...(difference
        ? [
            m.value1_value2_value3_value4_to_finish({
              value1: difference > 0 ? m.move() : m.add(),
              value2: Math.abs(difference),
              value3: Math.abs(difference) === 1 ? m.card_singular() : m.card_plural(),
              value4: difference > 0 ? m.to_sideboard() : m.to_main_deck(),
            }),
          ]
        : []),
      ...(validateDraft ? validateDraft(draft) : deckIssues(draft, true, format)),
    ]),
  ];
  const valid = issues.length === 0;
  const changed =
    JSON.stringify(grouped(draft.main)) !== JSON.stringify(grouped(deck.main)) ||
    draft.champion !== deck.champion;
  const candidates = riftboundPreparationChampions(draft, getCard);
  const cardName = (id: string) => matchCardName(id, getRiftboundCardName(id, getCard(id).name));
  const move = (zone: "main" | "sideboard", id: string) => {
    if (expired || disabled || !editable) return;
    const destination = zone === "main" ? "sideboard" : "main";
    setDraft((current) => {
      const source = [...(current[zone] ?? [])];
      const index = source.indexOf(id);
      if (index < 0) return current;
      source.splice(index, 1);
      return { ...current, [zone]: source, [destination]: [...(current[destination] ?? []), id] };
    });
    setAnnouncement(
      m.moved_one_value1_to_value2({
        value1: cardName(id),
        value2: destination === "main" ? m.main_pile() : m.sideboard_pile(),
      }),
    );
  };
  const chooseChampion = (id: string | null) => {
    if (
      !id ||
      id === draft.champion ||
      expired ||
      disabled ||
      !editable ||
      !candidates.includes(id)
    )
      return;
    const zone = draft.main.includes(id) ? "main" : "sideboard";
    const cards = [...(draft[zone] ?? [])];
    cards[cards.indexOf(id)] = draft.champion;
    setDraft({ ...draft, champion: id, [zone]: cards });
    setChoosingChampion(false);
  };
  return (
    <div className="riftbound-sideboard-backdrop">
      <FocusTrap active={!preview && !showStats}>
        <section
          className="riftbound-sideboard"
          role={cinematic ? undefined : "dialog"}
          aria-modal={cinematic ? undefined : true}
          aria-labelledby="sideboard-title"
        >
          <header className="riftbound-sideboard-heading">
            <div>
              <span className="riftbound-sideboard-eyebrow">
                {m.riftbound()} {gameNumber ? m.game_gamenumber({ gameNumber }) : m.preparation()}
              </span>
              <h1 id="sideboard-title">{m.prepare_your_deck()}</h1>
            </div>

            <aside className="riftbound-sideboard-champion">
              <span className="riftbound-sideboard-eyebrow">{m.chosen_champion()}</span>
              <button
                className="riftbound-sideboard-portrait"
                data-autofocus
                onClick={() => setPreview(draft.champion)}
                aria-label={m.preview_value1({ value1: cardName(draft.champion) })}
              >
                <img src={imageFor(draft.champion)} alt={cardName(draft.champion)} />
              </button>
              <strong>{cardName(draft.champion)}</strong>
              <Button
                variant="default"
                disabled={expired || disabled || !editable || candidates.length < 2}
                onClick={() => setChoosingChampion(!choosingChampion)}
              >
                {m.change_champion()}
              </Button>
              {choosingChampion && (
                <NativeSelect
                  label={m.choose_champion()}
                  data={candidates.map((value) => ({ value, label: cardName(value) }))}
                  value={draft.champion}
                  onChange={(event) => chooseChampion(event.currentTarget.value)}
                />
              )}
            </aside>
          </header>
          {series && !cinematic && (
            <RiftboundPreparationCards series={series} battlefields compact />
          )}
          {controls && <div className="riftbound-sideboard-controls">{controls}</div>}
          <div className="riftbound-sideboard-content">
            {(["main", "sideboard"] as const).map((zone) => {
              const main = zone === "main";
              const cards = main ? draft.main : sideboard;
              const groupByType = pileOptions[zone].grouped;
              const descending = pileOptions[zone].descending;
              return (
                <section
                  className="riftbound-sideboard-pile"
                  key={zone}
                  aria-label={main ? m.main_deck() : m.sideboard()}
                >
                  <div className="riftbound-sideboard-pile-heading">
                    <IconCards size={20} />
                    <h2>{main ? m.main_deck() : m.sideboard()}</h2>
                    <span data-invalid={main && difference !== 0}>
                      {cards.length + (main ? 1 : 0)}
                      {main && <small> / {deck.main.length + 1}</small>}
                    </span>
                    <div className="riftbound-sideboard-pile-tools">
                      <button
                        type="button"
                        aria-label={m.group_value1_by_type({
                          value1: main ? m.main_pile() : m.sideboard_pile(),
                        })}
                        aria-pressed={groupByType}
                        title={groupByType ? m.group_by_type_on() : m.group_by_type_off()}
                        onClick={() =>
                          setPileOptions((current) => ({
                            ...current,
                            [zone]: { ...current[zone], grouped: !groupByType },
                          }))
                        }
                      >
                        <IconCategory size={18} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        title={m.cost_value1_click_to_reverse({
                          value1: descending ? m.high_to_low() : m.low_to_high(),
                        })}
                        aria-label={m.sort_value1_by_cost_value2({
                          value1: main ? m.main_pile() : m.sideboard_pile(),
                          value2: descending ? m.ascending() : m.descending(),
                        })}
                        onClick={() =>
                          setPileOptions((current) => ({
                            ...current,
                            [zone]: { ...current[zone], descending: !descending },
                          }))
                        }
                      >
                        {descending ? (
                          <IconSortDescendingNumbers size={18} aria-hidden="true" />
                        ) : (
                          <IconSortAscendingNumbers size={18} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="riftbound-sideboard-rows">
                    {(groupByType ? cardGroups : [m.all_cards()]).map((group) => {
                      const entries = grouped(cards)
                        .filter(([id]) => !groupByType || cardGroup(id) === group)
                        .sort(([a], [b]) => {
                          const left = riftboundCardsByCanonicalId.get(a);
                          const right = riftboundCardsByCanonicalId.get(b);
                          return (
                            ((left?.energy ?? Infinity) - (right?.energy ?? Infinity)) *
                              (descending ? -1 : 1) ||
                            (left?.power ?? 0) - (right?.power ?? 0) ||
                            cardName(a).localeCompare(cardName(b))
                          );
                        });
                      if (!entries.length) return null;
                      return (
                        <section
                          className="riftbound-sideboard-group"
                          key={group}
                          aria-label={group}
                        >
                          {groupByType && (
                            <h3>
                              {group}
                              <span>{entries.reduce((total, [, count]) => total + count, 0)}</span>
                            </h3>
                          )}
                          {entries.map(([id, count]) => {
                            const card = riftboundCardsByCanonicalId.get(id);
                            return (
                              <div className="riftbound-sideboard-row" key={id}>
                                <button
                                  disabled={expired || disabled || !editable}
                                  className="riftbound-sideboard-transfer"
                                  onClick={() => move(zone, id)}
                                  aria-label={m.move_value1_to_value2({
                                    value1: cardName(id),
                                    value2: main ? m.sideboard_pile() : m.main_pile(),
                                  })}
                                >
                                  <span className="riftbound-sideboard-art" aria-hidden="true">
                                    <img src={imageFor(id)} alt="" loading="lazy" />
                                  </span>
                                  <span
                                    className="riftbound-sideboard-cost"
                                    title={m.energy_cost()}
                                    aria-label={m.energy_cost_value1({
                                      value1: card?.energy ?? "unknown",
                                    })}
                                  >
                                    {card?.energy === undefined ? (
                                      "—"
                                    ) : (
                                      <RiftboundRulesText text={`:rb_energy_${card.energy}:`} />
                                    )}
                                  </span>
                                  <span className="riftbound-sideboard-name">{cardName(id)}</span>
                                  <span className="riftbound-sideboard-row-controls">
                                    <span className="riftbound-sideboard-row-stats">
                                      {(card?.power ?? 0) > 0 && (
                                        <span
                                          className="riftbound-sideboard-stat"
                                          title={m.rune_power_cost()}
                                        >
                                          <RiftboundRulesText
                                            text={`:rb_rune_rainbow: ${card?.power}`}
                                          />
                                        </span>
                                      )}
                                      {card?.might !== undefined && (
                                        <span
                                          className="riftbound-sideboard-stat"
                                          title={m.unit_might()}
                                          aria-label={m.might_might({ might: card.might })}
                                        >
                                          <RiftboundRulesText text={`:rb_might: ${card.might}`} />
                                        </span>
                                      )}
                                    </span>
                                    <span
                                      className="riftbound-sideboard-quantity"
                                      title={m.copies_count({ count })}
                                      aria-label={m.count_copies({ count })}
                                    >
                                      {count}
                                    </span>
                                    {main ? (
                                      <IconArrowRight size={17} />
                                    ) : (
                                      <IconArrowLeft size={17} />
                                    )}
                                  </span>
                                </button>
                                <button
                                  className="riftbound-sideboard-preview"
                                  aria-label={m.preview_value1({ value1: cardName(id) })}
                                  onClick={() => setPreview(id)}
                                >
                                  <IconEye size={17} aria-hidden="true" />
                                </button>
                              </div>
                            );
                          })}
                        </section>
                      );
                    })}
                    {!cards.length && (
                      <div className="riftbound-sideboard-empty">
                        <IconCards size={30} />
                        <strong>{main ? m.main_deck_is_empty() : m.no_sideboard_cards()}</strong>
                        <p>
                          {!editable
                            ? m.your_registered_deck_has_no_cards_in_this_pile()
                            : main
                              ? m.move_cards_back_from_your_sideboard()
                              : m.click_a_main_deck_card_to_move_it_here()}
                        </p>
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
          <footer className="riftbound-sideboard-footer">
            {remaining !== undefined && (
              <progress
                className="riftbound-sideboard-time-track"
                aria-label={m.preparation_time_remaining()}
                max={Math.max(1, deadlineAt! - (serverTime ?? anchor.current.received))}
                value={remaining}
              />
            )}
            <div
              className="riftbound-sideboard-clock"
              data-urgent={remaining !== undefined && remaining <= 30000}
              role="timer"
              aria-label={
                remaining === undefined ? m.preparation_elapsed() : m.preparation_remaining()
              }
            >
              <IconClock size={18} />
              <strong>{time}</strong>
              <span>
                {remaining === undefined ? "elapsed" : expired ? m.time_expired() : "remaining"}
              </span>
            </div>
            <div
              className="riftbound-sideboard-validity"
              data-invalid={!valid || expired}
              role="status"
            >
              {valid && !expired ? <IconCheck size={20} /> : <IconAlertTriangle size={20} />}
              <div>
                <strong>
                  {expired
                    ? m.preparation_time_expired()
                    : valid
                      ? m.deck_ready()
                      : m.deck_incomplete()}
                </strong>
                <span>
                  {expired
                    ? m.waiting_for_the_match_to_continue()
                    : valid
                      ? m.value1_cards_length_in_sideboard({
                          value1: draft.main.length + 1,
                          length: sideboard.length,
                        })
                      : issues[0]}
                </span>
                {issues.length > 1 && (
                  <details>
                    <summary>
                      {m.view_all_issues()}
                      {issues.length})
                    </summary>
                    <ul>
                      {issues.map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            </div>
            <div className="riftbound-sideboard-actions">
              <Button variant="subtle" onClick={() => setShowStats(true)}>
                {m.stats()}
              </Button>
              <Button
                variant="default"
                disabled={!changed || expired || disabled}
                onClick={() => {
                  setDraft(structuredClone(deck));
                  setChoosingChampion(false);
                  setAnnouncement(m.deck_changes_reset());
                }}
              >
                {m.reset_changes()}
              </Button>
              <Button
                className="riftbound-sideboard-confirm"
                disabled={!valid || expired || disabled}
                onClick={() => {
                  if (onConfirm) {
                    if (valid && !expired && !disabled) onConfirm(draft);
                    return;
                  }
                  if (
                    valid &&
                    !expired &&
                    onPrepare?.({
                      type: "sideboard",
                      champion: draft.champion,
                      main: draft.main,
                      sideboard,
                    })
                  )
                    onPrepare?.({ type: "confirmPreparation" });
                }}
              >
                {m.confirm_deck()}
              </Button>
            </div>
          </footer>
          {error && (
            <Alert color="red" className="riftbound-sideboard-error">
              {error}
            </Alert>
          )}
          <span className="riftbound-sideboard-sr" aria-live="polite">
            {announcement}
          </span>
        </section>
      </FocusTrap>
      <Modal
        opened={showStats}
        onClose={() => setShowStats(false)}
        title={m.deck_statistics()}
        closeButtonProps={{ "aria-label": m.close_deck_statistics() }}
        centered
        size="lg"
        zIndex={300}
      >
        <RiftboundDeckStats deck={draft} baseline={deck} />
        <p>{instruction ?? m.click_a_card_to_move_one_copy_to_the_other()}</p>
      </Modal>
      <Modal
        closeButtonProps={{ "aria-label": m.close_card_preview() }}
        zIndex={300}
        opened={!!preview}
        onClose={() => setPreview(undefined)}
        title={preview ? cardName(preview) : m.card_preview()}
        size={360}
        centered
      >
        {preview && (
          <img
            style={{ width: "100%", height: "auto" }}
            src={imageFor(preview)}
            alt={cardName(preview)}
          />
        )}
      </Modal>
    </div>
  );
}
