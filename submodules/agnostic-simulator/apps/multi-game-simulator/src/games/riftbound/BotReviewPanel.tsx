import { Button, Stack, Text, Textarea } from "@mantine/core";
import { botPresentationStart, type BotMatch } from "./bot-match";
import { useMemo } from "react";
import type { BotReviewRecorder } from "./bot-review";
import { botPresentationCues } from "./bot-presentation";
import type { PlayerId } from "@tcg/riftbound-engine";

export function BotReviewPanel({
  match,
  recorder,
  viewer,
}: {
  match: BotMatch;
  recorder: BotReviewRecorder;
  viewer: PlayerId;
}) {
  const entry = recorder.steps.find((step) => step.revision === match.cursor);
  const frame = match.frames[match.cursor]!;
  const from = entry?.fromRevision ?? botPresentationStart(match, match.cursor);
  const before = match.cursor > 0 ? match.frames[from] : undefined;
  const expectedCues = botPresentationCues(match, match.cursor, viewer);
  // State snapshots do not change when a motion/audio callback updates evidence.
  const stateEvidence = useMemo(
    () =>
      JSON.stringify(
        {
          action: match.session.actions[match.cursor - 1],
          ...(from < match.cursor - 1
            ? { actions: match.session.actions.slice(from, match.cursor) }
            : {}),
          before: before?.state,
          after: frame.state,
        },
        null,
        2,
      ),
    [match, from, before, frame],
  );
  return (
    <details>
      <summary>
        Review evidence ({recorder.steps.filter((step) => step.reviewed).length}/
        {match.session.revision} reviewed)
      </summary>
      <Stack gap="xs">
        <Text size="xs">
          Inspect rules, bot choices, motion, and sound before marking a step reviewed. Lifecycle
          events alone do not prove visual or audio quality.
        </Text>
        <Text size="xs">
          Presentation: {recorder.busy ? "in progress" : "idle"}. Expected cues:{" "}
          {expectedCues.join(", ") || "none"}.
        </Text>
        {entry && (
          <>
            {entry.decision && (
              <Text size="xs">
                Decision: {Math.round(entry.decision.durationMs)} ms · {entry.decision.nodes} nodes
                · depth {entry.decision.depth}.
                {entry.decision.continuation ? " Continuing the validated payment plan." : ""}
              </Text>
            )}
            <Text size="xs">
              {entry.issue ??
                `Settled in ${entry.settledAt === undefined ? "…" : Math.round(entry.settledAt - entry.startedAt)} ms`}
            </Text>
            <Textarea
              label="Step review notes"
              value={entry.note}
              onChange={(event) =>
                recorder.annotate(match.cursor, event.currentTarget.value, false)
              }
            />
            <Button
              size="xs"
              disabled={recorder.busy}
              onClick={() => recorder.annotate(match.cursor, entry.note, !entry.reviewed)}
            >
              {entry.reviewed ? "Reopen step review" : "Mark step reviewed"}
            </Button>
          </>
        )}
        <Text size="xs">
          Audio “played” is a request; “started” is a real playback callback. Muted or unavailable
          cues are separate outcomes.
        </Text>
        <pre className="riftbound-bot-json" aria-label="Step presentation evidence">
          {JSON.stringify({ expectedCues, ...entry }, null, 2)}
        </pre>
        <details>
          <summary>Before and after state</summary>
          <pre className="riftbound-bot-json" aria-label="Step state evidence">
            {stateEvidence}
          </pre>
        </details>
      </Stack>
    </details>
  );
}
