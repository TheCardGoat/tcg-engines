import { Anchor, Button, Group, Stack, Text } from "@mantine/core";
import type { LiveMatchBootstrapV1 } from "@tcg/game-page-contract";
import { useState } from "react";
import { saveHostedReplayOnDevice } from "../../runtime/replayActions";
import { matchReturnUrl } from "../../routes/match-return-url";
import { MatchNotes } from "./MatchNotes";

export function FinishedGame({
  bootstrap,
  gameWinner,
}: {
  bootstrap: LiveMatchBootstrapV1;
  gameWinner?: string | null;
}) {
  const { match, game, viewer } = bootstrap;
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const winner = match.participants.find((p) => p.id === gameWinner);
  const matchWinner = match.participants.find((p) => p.id === match.winnerId);
  async function save() {
    setSaveState("saving");
    try {
      await saveHostedReplayOnDevice("lorcana", game.gameId);
      setSaveState("saved");
    } catch {
      setSaveState("failed");
    }
  }
  return (
    <Stack gap="xs" aria-label="Game result" role="region">
      {winner && <Text role="status">{winner.displayName} wins</Text>}
      {match.status === "completed" && matchWinner && (
        <Text>Match winner · {matchWinner.displayName}</Text>
      )}
      {match.scores && (
        <Text>
          Match score ·{" "}
          {match.participants
            .map((p) => p.displayName + " " + (match.scores?.[p.id] ?? 0))
            .join(" · ")}
        </Text>
      )}
      <Group gap="xs">
        {match.status === "in_progress" &&
          match.currentGameId &&
          match.currentGameId !== game.gameId && (
            <Anchor
              href={
                "/lorcana/simulator/matches/" +
                encodeURIComponent(match.matchId) +
                "/games/" +
                encodeURIComponent(match.currentGameId)
              }
            >
              Continue to next game
            </Anchor>
          )}
        {match.status === "completed" && (
          <>
            {(match.gameIds.length ? match.gameIds : [game.gameId]).map((id, index) => (
              <Anchor key={id} href={"/lorcana/simulator/replay/" + encodeURIComponent(id)}>
                {match.gameIds.length > 1 ? "Replay game " + (index + 1) : "View replay"}
              </Anchor>
            ))}
            <Button
              disabled={saveState === "saving" || saveState === "saved"}
              onClick={() => void save()}
            >
              {saveState === "saved" ? "Replay saved" : "Save replay on device"}
            </Button>
          </>
        )}
        <Anchor
          href={matchReturnUrl(
            "lorcana",
            typeof window === "undefined" ? "" : window.location.search,
          )}
        >
          Return to matchmaking
        </Anchor>
      </Group>
      {saveState === "failed" && <Text role="alert">Could not save the replay. Try again.</Text>}
      {viewer.role === "player" && <MatchNotes key={game.gameId} gameId={game.gameId} />}
    </Stack>
  );
}
