import { useState } from "react";
import { Alert, Button, Group, Modal, NativeSelect, Stack, Text } from "@mantine/core";
import { z } from "zod";
import type { MatchPreparation } from "@tcg/protocol/preparation";
import type { GameSlug } from "@tcg/simulator-contract";
import { playUrl } from "../runtime/gameRuntimeApi";

const choicesSchema = z.object({
  data: z.array(z.object({ name: z.string(), deckVersionId: z.string() })),
});
export function PreparationDeckChoice({
  gameSlug,
  preparation,
  refresh,
}: {
  gameSlug: GameSlug;
  preparation: MatchPreparation;
  refresh: () => Promise<void>;
}) {
  const [opened, setOpened] = useState(false);
  const [choices, setChoices] = useState<z.infer<typeof choicesSchema>["data"]>([]);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = `/matches/${encodeURIComponent(preparation.matchId)}/pregame`;
  async function open() {
    setOpened(true);
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(playUrl(gameSlug, `${base}/decks`), {
        credentials: "include",
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error("Could not load your decks. Try again.");
      const { data } = choicesSchema.parse(await response.json());
      setChoices(data);
      setSelected(
        data.find((d) => d.deckVersionId === preparation.deckVersionId)?.deckVersionId ??
          data[0]?.deckVersionId ??
          "",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load decks.");
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(playUrl(gameSlug, `${base}/deck`), {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deckVersionId: selected,
          gameId: preparation.gameId,
          phaseToken: preparation.phaseToken,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        const body = z.object({ message: z.string().optional() }).parse(await response.json());
        throw new Error(body.message ?? "Could not change the deck. Refresh and try again.");
      }
      await refresh();
      setOpened(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change the deck.");
    } finally {
      setBusy(false);
    }
  }
  if (!preparation.canChangeDeck) return null;
  return (
    <>
      <Button
        pos="fixed"
        bottom={{ base: 112, sm: 88 }}
        right={{ base: 16, sm: 40 }}
        style={{ zIndex: 250 }}
        onClick={() => void open()}
      >
        Change deck for this game
      </Button>
      <Modal
        zIndex={350}
        opened={opened}
        onClose={() => setOpened(false)}
        title="League deck selection"
        centered
      >
        <Stack>
          <Text size="sm">
            Choose a legal deck before you confirm preparation. You can choose another deck for the
            next game.
          </Text>
          {error && (
            <Alert color="red" role="alert">
              {error}
            </Alert>
          )}
          <NativeSelect
            label="Your decks"
            value={selected}
            onChange={(e) => setSelected(e.currentTarget.value)}
            data={choices.map((d) => ({ value: d.deckVersionId, label: d.name }))}
            disabled={busy}
          />
          <Group justify="flex-end">
            <Button onClick={() => void save()} disabled={busy || !selected} loading={busy}>
              Use this deck
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
