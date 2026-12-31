import { matchCardName } from "./match-card-text";
import { m } from "../../i18n/messages";
import { useEffect, useState } from "react";
import { PracticeDeckImport } from "./PracticeDeckImport";
import { Alert, Button, NativeSelect, Stack, Text } from "@mantine/core";
import type { GameConfig } from "@tcg/riftbound-engine";
import { practiceDecks, selectedPracticeDeck, type PracticeDeckSelection } from "./practice-decks";

import {
  loadSavedPracticeDecks,
  savePracticeDeck,
  SAVED_PRACTICE_DECKS_KEY,
  SAVED_PRACTICE_DECKS_CHANGED,
} from "./saved-practice-decks";

export function PracticeDeckSelectors({
  value,
  onChange,
  human,
}: {
  value: PracticeDeckSelection;
  onChange: (value: PracticeDeckSelection) => void;
  human: boolean;
}) {
  const [library, setLibrary] = useState<ReturnType<typeof loadSavedPracticeDecks>>({
    decks: [],
    warning: null,
  });
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  useEffect(() => {
    const refresh = () => setLibrary(loadSavedPracticeDecks());
    const onStorage = (event: StorageEvent) => {
      if (event.key === SAVED_PRACTICE_DECKS_KEY || event.key === null) refresh();
    };
    refresh();
    window.addEventListener("storage", onStorage);
    window.addEventListener(SAVED_PRACTICE_DECKS_CHANGED, refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(SAVED_PRACTICE_DECKS_CHANGED, refresh);
    };
  }, []);
  const [importing, setImporting] = useState<0 | 1 | null>(null);
  const labelFor = (seat: 0 | 1) =>
    human ? (seat === 0 ? m.your_deck() : m.bot_deck()) : m.bot_value1_deck({ value1: seat + 1 });
  return (
    <Stack gap="xs">
      {([0, 1] as const).map((seat) => {
        const selected = selectedPracticeDeck(value[seat]);
        const label = labelFor(seat);
        const deck = selected.deck;
        const imported = typeof value[seat] === "string" ? null : value[seat];
        const savedEntries = library.decks.map(selectedPracticeDeck);
        const customEntry =
          imported && !savedEntries.some((entry) => entry.id === selected.id) ? selected : null;
        return (
          <Stack key={seat} gap={4}>
            <NativeSelect
              label={label}
              value={selected.id}
              data={[...practiceDecks, ...savedEntries, ...(customEntry ? [customEntry] : [])].map(
                (entry) => ({
                  value: entry.id,
                  label: entry.id.startsWith("saved:")
                    ? m.saved_label({ label: entry.label })
                    : entry.id === "custom"
                      ? m.imported_label({ label: entry.label })
                      : entry.label,
                  disabled: entry.issues.length > 0,
                }),
              )}
              onChange={(event) => {
                const id = event.currentTarget.value;
                const next =
                  library.decks.find((entry) => entry.savedId === id) ??
                  (id === selected.id && imported
                    ? imported
                    : id === "custom" || id.startsWith("saved:")
                      ? null
                      : id);
                if (next) onChange(seat === 0 ? [next, value[1]] : [value[0], next]);
              }}
            />
            <Button variant="subtle" size="compact-sm" onClick={() => setImporting(seat)}>
              {m.import()} {label.toLowerCase()}
            </Button>
            {selected.issues.length > 0 && <Alert color="red">{selected.issues.join("; ")}</Alert>}
            <details>
              <summary>
                {m.view()} {label.toLowerCase()}
              </summary>
              <Text size="xs">
                {m.legend_label()} {matchCardName(deck.legend)}
              </Text>
              <Text size="xs">
                {m.champion_label()} {matchCardName(deck.champion)}
              </Text>
              {(
                [
                  [m.main_deck(), deck.main],
                  [m.runes(), deck.runes],
                  [m.battlefields(), deck.battlefields],
                  [m.sideboard(), deck.sideboard ?? []],
                ] as const
              ).map(([title, cards]) => {
                const counts = new Map<string, number>();
                for (const id of cards) counts.set(id, (counts.get(id) ?? 0) + 1);
                return (
                  <div key={title}>
                    <Text size="xs" fw={600}>
                      {title} ({cards.length}
                      {title === "Main deck" ? " + champion" : ""})
                    </Text>
                    {Array.from(counts, ([id, count]) => (
                      <Text size="xs" key={id}>
                        {count} × {matchCardName(id)}
                      </Text>
                    ))}
                  </div>
                );
              })}
            </details>
          </Stack>
        );
      })}
      {importing !== null && (
        <PracticeDeckImport
          label={labelFor(importing)}
          currentDeck={selectedPracticeDeck(value[importing]).deck}
          onClose={() => setImporting(null)}
          onImport={(deck) => {
            let accepted = deck;
            try {
              accepted = savePracticeDeck(deck);
              setSaveMessage(m.saved_locally_label({ label: accepted.label }));
              setSaveError(null);
              window.dispatchEvent(new Event(SAVED_PRACTICE_DECKS_CHANGED));
            } catch {
              setSaveMessage(null);
              setSaveError(m.this_deck_could_not_be_saved_locally_you_can_use());
            }
            onChange(importing === 0 ? [accepted, value[1]] : [value[0], accepted]);
            setImporting(null);
          }}
        />
      )}
      {(saveError || library.warning) && (
        <Alert color="yellow" title={m.local_deck_storage()}>
          {saveError ?? library.warning}
        </Alert>
      )}
      {saveMessage && (
        <Text size="xs" aria-live="polite">
          {saveMessage}
        </Text>
      )}
      <Text size="xs">{m.saved_decks_are_available_to_both_seats_in_both_bot()}</Text>
      <Text size="xs">{m.selections_apply_when_you_start_a_new_game()}</Text>
    </Stack>
  );
}

/** Read the active configuration, never the uncommitted selectors. */
export function ActivePracticeDecks({
  players,
  human,
}: {
  players: GameConfig["players"];
  human: boolean;
}) {
  return (
    <Text size="xs" aria-label={m.active_decks()}>
      {human ? m.you() : m.bot_1()}: {matchCardName(players[0].legend)}
      <br />
      {human ? m.bot() : m.bot_2()}: {matchCardName(players[1].legend)}
    </Text>
  );
}
