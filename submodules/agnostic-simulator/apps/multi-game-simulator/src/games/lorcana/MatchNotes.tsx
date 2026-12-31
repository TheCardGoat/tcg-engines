import { Button, Stack, Text, Textarea } from "@mantine/core";
import { useEffect, useState } from "react";
import { z } from "zod";
import { useSimulatorAuth } from "../../simulator/providers/auth-context";
import { matchHistoryUrl } from "../../runtime/gameRuntimeApi";

const envelope = z.object({
  gameId: z.string(),
  note: z.string(),
  canSaveNote: z.boolean().optional(),
});

async function requestMatchNote(gameId: string, signal?: AbortSignal, note?: string) {
  const write = note !== undefined;
  const response = await fetch(
    matchHistoryUrl(
      "lorcana",
      "/games/" + encodeURIComponent(gameId) + (write ? "/notes" : "/post-game"),
    ),
    {
      credentials: "include",
      cache: "no-store",
      signal,
      ...(write
        ? {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ note }),
          }
        : {}),
    },
  );
  if (!response.ok) throw new Error("Cannot access the match note.");
  const record = envelope.parse(await response.json());
  if (record.gameId !== gameId) throw new Error("Unexpected game.");
  return record;
}

export function MatchNotes({ gameId }: { gameId: string }) {
  const { auth } = useSimulatorAuth();
  if (!auth?.user || auth.user.isAnonymous) return null;
  return <PrivateMatchNotes key={gameId} gameId={gameId} />;
}

function PrivateMatchNotes({ gameId }: { gameId: string }) {
  const [record, setRecord] = useState<z.infer<typeof envelope>>();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    requestMatchNote(gameId, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setRecord(result);
        setDraft(result.note);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load your note.");
      });
    return () => controller.abort();
  }, [gameId, attempt]);
  async function save() {
    if (!record?.canSaveNote || saving) return;
    setSaving(true);
    setError("");
    try {
      const updated = await requestMatchNote(gameId, undefined, draft);
      setRecord(updated);
      setDraft(updated.note);
    } catch {
      setError("Could not save your note. Your edits are still here.");
    } finally {
      setSaving(false);
    }
  }
  if (!record)
    return error ? (
      <Stack>
        <Text role="alert">{error}</Text>
        <Button onClick={() => setAttempt((n) => n + 1)}>Retry loading note</Button>
      </Stack>
    ) : null;
  if (!record.canSaveNote) return null;
  return (
    <Stack gap="xs">
      <Textarea
        label="Private match note"
        value={draft}
        disabled={saving}
        onChange={(event) => setDraft(event.currentTarget.value)}
      />
      <Button disabled={saving || draft === record.note} onClick={() => void save()}>
        {saving ? "Saving…" : "Save note"}
      </Button>
      {error && <Text role="alert">{error}</Text>}
    </Stack>
  );
}
