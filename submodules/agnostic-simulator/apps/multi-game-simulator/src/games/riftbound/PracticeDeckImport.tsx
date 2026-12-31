import { m } from "../../i18n/messages";
import { getRiftboundCardName } from "@tcg/riftbound-cards";
import { useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  FileInput,
  Group,
  Modal,
  NativeSelect,
  Stack,
  Text,
  Textarea,
} from "@mantine/core";
import type { DeckList } from "@tcg/riftbound-engine";
import {
  importedPracticeDeck,
  MAX_DECK_IMPORT_BYTES,
  practiceDeckTemplate,
  readPracticeDeck,
} from "./deck-import";
import type { CustomPracticeDeck } from "./practice-decks";

export function PracticeDeckImport({
  label,
  currentDeck,
  onClose,
  onImport,
}: {
  label: string;
  currentDeck: DeckList;
  onClose: () => void;
  onImport: (deck: CustomPracticeDeck) => void;
}) {
  const [raw, setRaw] = useState("");
  const [champion, setChampion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ReturnType<typeof readPracticeDeck> | null>(null);
  const [loading, setLoading] = useState(false);
  const reading = useRef(0);
  const edit = (text: string) => {
    reading.current++;
    setLoading(false);
    setRaw(text);
    setParsed(null);
    setChampion("");
    setError(null);
  };
  const validated = useMemo(() => {
    if (!parsed) return null;
    try {
      return { deck: importedPracticeDeck(parsed.document, champion), error: null };
    } catch (reason) {
      return { deck: null, error: reason instanceof Error ? reason.message : m.invalid_deck() };
    }
  }, [parsed, champion]);
  return (
    <Modal
      opened
      onClose={onClose}
      title={m.import_value1({ value1: label.toLowerCase() })}
      size="lg"
      centered
    >
      <Stack gap="sm">
        <Text size="sm">{m.paste_a_tcg_online_riftbound_text_or_json_export_or()}</Text>
        <Text size="sm">{m.include_the_chosen_champion_in_the_main_deck_count_you()}</Text>
        <FileInput
          label={m.deck_file()}
          accept=".txt,.json,text/plain,application/json"
          clearable
          onChange={async (file) => {
            edit("");
            if (!file) return;
            if (file.size > MAX_DECK_IMPORT_BYTES) {
              setError(m.deck_files_must_be_smaller_than_300_kb());
              return;
            }
            const request = ++reading.current;
            setLoading(true);
            try {
              const content = await file.text();
              if (request === reading.current) edit(content);
            } catch {
              if (request === reading.current) {
                setLoading(false);
                setError(m.could_not_read_this_file());
              }
            }
          }}
        />
        <Textarea
          label={m.deck_list()}
          value={raw}
          onChange={(event) => edit(event.currentTarget.value)}
          minRows={8}
          maxRows={14}
          autosize
          spellCheck={false}
        />
        <Group>
          <Button variant="light" onClick={() => edit(practiceDeckTemplate(currentDeck))}>
            {m.use_current_deck_as_template()}
          </Button>
          <Button
            disabled={!raw.trim() || loading}
            onClick={() => {
              try {
                const next = readPracticeDeck(raw);
                setParsed(next);
                setChampion(next.document.declarations?.chosenChampionId ?? "");
                setError(null);
              } catch (reason) {
                setParsed(null);
                setError(reason instanceof Error ? reason.message : m.could_not_read_this_deck());
              }
            }}
          >
            {m.read_deck()}
          </Button>
        </Group>
        {error && (
          <Alert color="red" title={m.import_failed()} style={{ whiteSpace: "pre-wrap" }}>
            {error}
          </Alert>
        )}
        {parsed && (
          <>
            <Text fw={600}>{parsed.document.name}</Text>
            <NativeSelect
              label={m.chosen_champion()}
              value={champion}
              onChange={(event) => setChampion(event.currentTarget.value)}
              data={[
                { value: "", label: m.select_a_champion() },
                ...parsed.champions.map((card) => ({
                  value: card.canonicalId,
                  label: getRiftboundCardName(card.canonicalId, card.name),
                })),
              ]}
            />
            {parsed.champions.length === 0 && (
              <Alert color="red">{m.no_matching_champion_unit_found_in_the_main_deck()}</Alert>
            )}
            {!!parsed.warnings.length && (
              <details>
                <summary>{m.import_notes()}</summary>
                {parsed.warnings.map((note, index) => (
                  <Text size="xs" key={index}>
                    {note}
                  </Text>
                ))}
              </details>
            )}
            {validated?.error && (
              <Alert color="red" title={m.deck_needs_changes()} style={{ whiteSpace: "pre-wrap" }}>
                {validated.error}
              </Alert>
            )}
            {validated?.deck && (
              <Text size="sm">
                {m.valid_deck()} {validated.deck.main.length + 1}{" "}
                {m.main_cards_including_the_champion()} {validated.deck.runes.length}{" "}
                {m.runes_label_label()} {validated.deck.battlefields.length}{" "}
                {m.battlefields_label()} {validated.deck.sideboard?.length ?? 0}{" "}
                {m.sideboard_cards()}{" "}
                {parsed.document.boards.bench.reduce((total, entry) => total + entry.quantity, 0)}{" "}
                {m.bench_cards_excluded()}
              </Text>
            )}
          </>
        )}
        <Group>
          <Button
            disabled={!validated?.deck || loading}
            onClick={() => {
              if (!validated?.deck || !parsed) return;
              onImport({ kind: "custom", label: parsed.document.name, deck: validated.deck });
            }}
          >
            {m.use_imported_deck()}
          </Button>
          <Button variant="subtle" onClick={onClose}>
            {m.cancel()}
          </Button>
        </Group>
        <Text size="xs">{m.use_imported_deck_saves_a_local_copy_for_both_bot()}</Text>
      </Stack>
    </Modal>
  );
}
