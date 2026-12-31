import { Button, Group, NativeSelect, Stack, Text } from "@mantine/core";
import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { materializeReplayFrameAtCursor } from "@tcg/game-page-contract/replay-materializer";
import { replayStepPosition } from "@tcg/game-page-contract/replay";
import type { SimulatorEventLogEntry } from "@tcg/simulator-contract";
import { INTERACTION_PROTOCOL_VERSION } from "@tcg/protocol";
import {
  createReplayArchive,
  replayArchiveFilename,
  loadReplayFromDevice,
  loadReplayWithSource,
  migrateLegacyBrowserReplays,
} from "@tcg/simulator-runtime/replay-library";
import { ReplayPlaybackController } from "@tcg/simulator-runtime/replay-playback";
import { ChatPanel, SimulatorRouteStatus } from "@tcg/simulator-ui";
import { CHAT_PRESETS, CHAT_PRESET_KEYS, systemChatMessageText } from "@tcg/simulator-runtime/chat";
import { playUrl } from "../../runtime/gameRuntimeApi";
import { parseNonNegativeIntegerQuery, syncReplayStepQuery } from "../../runtime/replayQuery";
import { lorcanaPublicLog, readPublicLogs } from "./public-log";
import { MatchNotes } from "./MatchNotes";
import { LorcanaTabletop } from "./LorcanaTabletop";
import { projectHostedTable } from "./hosted-table";

export default function ReplayPage() {
  const { gameId = "" } = useParams();
  const [query] = useSearchParams();
  const device = query.get("source") === "device";
  return (
    <ReplayLoader
      key={gameId + ":" + device}
      gameId={gameId}
      device={device}
      step={parseNonNegativeIntegerQuery(query.get("step")) ?? 0}
      version={parseNonNegativeIntegerQuery(query.get("stateVersion"))}
    />
  );
}

function ReplayLoader({
  gameId,
  device,
  step,
  version,
}: {
  gameId: string;
  device: boolean;
  step: number;
  version: number | null;
}) {
  const [controller, setController] = useState<ReplayPlaybackController>();
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    let active: ReplayPlaybackController | undefined;
    async function load() {
      if (device) await migrateLegacyBrowserReplays();
      const playback = device
        ? await loadReplayFromDevice("lorcana", gameId)
        : (
            await loadReplayWithSource({
              gameSlug: "lorcana",
              gameId,
              cloudUrl: playUrl("lorcana", "/replays/" + encodeURIComponent(gameId)),
            })
          ).playback;
      if (cancelled) return;
      if (!playback) throw new Error("This replay is not saved on this device.");
      if (playback.replay.gameId !== gameId || playback.replay.gameType !== "lorcana")
        throw new Error("The recording does not match this Lorcana game.");
      active = new ReplayPlaybackController(playback);
      if (version !== null) active.seekStateVersion(version);
      else active.seek(step);
      setController(active);
    }
    load().catch((e) => {
      if (!cancelled) setError(e instanceof Error ? e.message : "Cannot open recording.");
    });
    return () => {
      cancelled = true;
      active?.dispose();
    };
  }, [gameId, device, step, version]);
  if (error) return <SimulatorRouteStatus title="Replay unavailable" message={error} />;
  if (!controller) return <SimulatorRouteStatus title="Loading replay" />;
  return <ReplayBoard controller={controller} device={device} />;
}

function ReplayBoard({
  controller,
  device,
}: {
  controller: ReplayPlaybackController;
  device: boolean;
}) {
  const [snapshot, setSnapshot] = useState(controller.snapshot);
  useEffect(() => controller.subscribe(setSnapshot), [controller]);
  const { cursor, totalSteps } = snapshot;
  const { replay, chatMessages } = controller.playback;
  const table = useMemo(() => {
    const frame = materializeReplayFrameAtCursor(controller.playback, cursor);
    return projectHostedTable(frame.state, frame.resources, null, replay.participants);
  }, [controller, cursor, replay]);
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    window.history.replaceState(
      window.history.state,
      "",
      pathname + syncReplayStepQuery(search, cursor) + hash,
    );
  }, [cursor]);
  if (!table)
    return (
      <SimulatorRouteStatus
        title="Replay unavailable"
        message="The recording is missing its board or card data."
      />
    );
  const position = cursor ? replayStepPosition(replay.steps[cursor - 1]!) : null;
  const winner = replay.participants.find((p) => p.id === replay.metadata.winnerId);
  const seek = (target: number) => {
    controller.pause();
    controller.seek(target);
  };
  const turnStarts = replay.steps.flatMap((step, index) => {
    const turn = replayStepPosition(step).turnNumber;
    return index > 0 && turn !== replayStepPosition(replay.steps[index - 1]!).turnNumber
      ? [index + 1]
      : [];
  });
  const previousTurn = [0, ...turnStarts].filter((start) => start < cursor).at(-1);
  const nextTurn = turnStarts.find((start) => start > cursor);
  function download() {
    const href = URL.createObjectURL(createReplayArchive(controller.playback));
    const link = document.createElement("a");
    link.href = href;
    link.download = replayArchiveFilename(controller.playback);
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  const entries = replay.steps.slice(0, cursor).flatMap<SimulatorEventLogEntry>((s, i) => {
    const p = replayStepPosition(s);
    const messages = lorcanaPublicLog(
      readPublicLogs(s.logs.filter((log) => log.tag === "engine_log").map((log) => log.data)),
      table.result,
    );
    if (messages.length)
      return messages.map((line) => ({ ...line, id: i + "-" + line.id, turn: p.turnNumber }));
    const seat = replay.participants.find((seat) => seat.id === p.actorId);
    return {
      id: String(i),
      turn: p.turnNumber,
      phase: "",
      timestamp: new Date(p.timestamp).toISOString(),
      message: (seat?.displayName ?? "Player") + " · " + (s.acceptedMove?.moveId ?? "Undo"),
      tags: ["move"],
    };
  });
  const messages = (chatMessages ?? [])
    .filter((m) => cursor === totalSteps || m.timestamp <= (position?.timestamp ?? 0))
    .map((m) => {
      const key = CHAT_PRESET_KEYS.find((k) => k === m.presetKey);
      return {
        id: m.id,
        senderSide: m.kind === "system" ? ("system" as const) : ("opponent" as const),
        senderLabel:
          m.kind === "system"
            ? "System"
            : (replay.participants.find((p) => p.id === m.senderPlayerId)?.displayName ?? "Player"),
        timestamp: new Date(m.timestamp).toISOString(),
        text:
          m.kind === "system"
            ? systemChatMessageText(m.systemEvent ?? m.text)
            : key
              ? CHAT_PRESETS[key]
              : (m.text ?? ""),
      };
    });
  return (
    <LorcanaTabletop
      board={table.result}
      disabled
      submit={() => false}
      entries={entries}
      silent={!snapshot.isPlaying}
      view={{
        protocolVersion: INTERACTION_PROTOCOL_VERSION,
        gameSlug: "lorcana",
        actorId: "spectator",
        stateVersion: position?.stateVersion ?? 0,
        status: "waiting",
        actions: [],
      }}
      controls={
        <Stack gap="xs" component="nav" aria-label="Replay playback">
          <Text>
            Step {cursor} of {totalSteps}
          </Text>
          <input
            aria-label="Replay step"
            type="range"
            min={0}
            max={totalSteps}
            value={cursor}
            onChange={(e) => seek(Number(e.currentTarget.value))}
          />
          <Group gap="xs">
            <Button size="compact-xs" disabled={!cursor} onClick={() => seek(0)}>
              Start
            </Button>
            <Button size="compact-xs" disabled={!cursor} onClick={() => seek(cursor - 1)}>
              Previous
            </Button>
            <Button
              size="compact-xs"
              disabled={!totalSteps}
              onClick={() => (snapshot.isPlaying ? controller.pause() : controller.play())}
            >
              {snapshot.isPlaying ? "Pause" : "Play"}
            </Button>
            <Button
              size="compact-xs"
              disabled={cursor === totalSteps}
              onClick={() => seek(cursor + 1)}
            >
              Next
            </Button>
            <Button
              size="compact-xs"
              disabled={cursor === totalSteps}
              onClick={() => seek(totalSteps)}
            >
              End
            </Button>
          </Group>
          <NativeSelect
            label="Playback speed"
            value={snapshot.speed}
            data={[0.5, 1, 2, 4].map((v) => ({ value: String(v), label: v + "×" }))}
            onChange={(e) => controller.setSpeed(Number(e.currentTarget.value))}
          />
          {cursor === totalSteps && (
            <Text role="status">
              {winner
                ? winner.displayName + " won"
                : (replay.metadata.endReason ?? "Game complete")}
            </Text>
          )}
          <Group gap="xs">
            <Button
              size="compact-xs"
              disabled={previousTurn === undefined}
              onClick={() => previousTurn !== undefined && seek(previousTurn)}
            >
              Previous turn
            </Button>
            <Button
              size="compact-xs"
              disabled={nextTurn === undefined}
              onClick={() => nextTurn !== undefined && seek(nextTurn)}
            >
              Next turn
            </Button>
            <Button size="compact-xs" onClick={download}>
              Download replay
            </Button>
          </Group>
          <details>
            <summary>Fork from this step</summary>
            {replay.participants.map((p, index) => (
              <div key={p.id}>
                <a
                  href={`/lorcana/simulator/replay/${encodeURIComponent(replay.gameId)}/fork?step=${cursor}&side=${index === 0 ? "playerOne" : "playerTwo"}${device ? "&source=device" : ""}`}
                >
                  Play as {p.displayName}
                </a>
              </div>
            ))}
          </details>
          {!device && cursor === totalSteps && (
            <MatchNotes key={replay.gameId} gameId={replay.gameId} />
          )}
          <a href="/lorcana/matchmaking/replays">Back to replays</a>
          {chatMessages && (
            <details>
              <summary>Match chat</summary>
              <ChatPanel messages={messages} presets={[]} readOnly />
            </details>
          )}
        </Stack>
      }
    />
  );
}
