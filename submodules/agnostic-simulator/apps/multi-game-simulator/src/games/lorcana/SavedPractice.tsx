import { Alert, Button, Stack } from "@mantine/core";
import {
  createLiveMatchSession,
  LIVE_MATCH_HEARTBEAT_INTERVAL_MS,
  type LiveMatchBootstrapV1,
} from "@tcg/game-page-contract";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { acquireRootGatewayHandle } from "../../lib/gateway/root-socket";
import { createPracticeSession } from "./practice-session";
import { practiceHistoryCursor, practiceWrite, restoreSavedPractice } from "./saved-practice";
import { FinishedGame } from "./FinishedGame";
import { LiveMatchChatPanel } from "../../simulator/chat/LiveMatchChatPanel";
import { matchReturnUrl } from "../../routes/match-return-url";
import { readPublicLogs } from "./public-log";
import PracticeMatch from "./PracticeMatch";
import { record } from "./hosted-table";

const storedSettings = z.object({
  gameId: z.string(),
  matchId: z.string(),
  gameProfileId: z.string(),
  deckConfig: z.object({
    playerOneDeckText: z.string(),
    playerTwoDeckText: z.string(),
    seed: z.string(),
    strategyId: z.string().optional(),
  }),
});
type Settings = z.infer<typeof storedSettings>["deckConfig"];
type Engine = ReturnType<typeof createPracticeSession>;

function localSettings(bootstrap: LiveMatchBootstrapV1) {
  try {
    const saved = storedSettings.safeParse(
      JSON.parse(localStorage.getItem("lorcana.simulator.practiceMatch.session") ?? "null"),
    );
    if (
      saved.success &&
      bootstrap.viewer.role === "player" &&
      saved.data.gameId === bootstrap.game.gameId &&
      saved.data.matchId === bootstrap.match.matchId &&
      saved.data.gameProfileId === bootstrap.viewer.actorId
    )
      return saved.data.deckConfig;
  } catch {
    /* Device settings are optional when a snapshot exists. */
  }
}

export function SavedPractice({
  bootstrap,
  settings,
}: {
  bootstrap: LiveMatchBootstrapV1;
  settings?: Settings;
}) {
  const [logs, setLogs] = useState(() =>
    readPublicLogs(bootstrap.history.engineLogs.map((e) => e.data)),
  );
  const [engine, setEngine] = useState<Engine>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [strategy, setStrategy] = useState<string>();
  const [revision, setRevision] = useState(0);
  const [humanSeat, setHumanSeat] = useState<0 | 1>(0);
  const saveRef = useRef<(move: string) => void>(() => {});
  const save = useCallback((move: string) => saveRef.current(move), []);
  useEffect(() => {
    const { game, match, viewer } = bootstrap;
    if (viewer.role !== "player" || !bootstrap.realtime) return;
    const seats = [...match.participants].sort((a, b) => a.seat - b.seat).map((p) => p.id);
    const human = seats.indexOf(viewer.actorId);
    if (seats.length !== 2 || (human !== 0 && human !== 1)) {
      setError("Could not identify your seat.");
      return;
    }
    setHumanSeat(human);
    const device = localSettings(bootstrap);
    const config = settings ? { ...settings, seed: device?.seed ?? settings.seed } : device;
    setStrategy(config?.strategyId);
    const handle = acquireRootGatewayHandle("lorcana");
    let current: Engine | undefined;
    let version: number | null = null;
    let cursor = { moves: 0, logs: 0 };
    let pending: string | undefined;
    let timeout: ReturnType<typeof setTimeout>;
    let joined = false;
    const lock = (message: string) => {
      clearTimeout(timeout);
      pending = undefined;
      joined = false;
      setBusy(true);
      setError(message);
    };
    const persist = (move: string) => {
      if (!current || pending || !joined) return;
      setBusy(true);
      const message = practiceWrite(current, game.gameId, seats, cursor, version, move);
      pending = crypto.randomUUID();
      timeout = setTimeout(
        () => lock("Save confirmation timed out. Reopen the last saved position."),
        10000,
      );
      handle.emit("push_state", { ...message, correlationId: pending });
    };
    saveRef.current = persist;
    const live = createLiveMatchSession({
      handle,
      bootstrap,
      heartbeatIntervalMs: LIVE_MATCH_HEARTBEAT_INTERVAL_MS,
      buildHeartbeatPayload: () => ({
        game: { gameId: game.gameId, matchId: match.matchId, stateVersion: version ?? 0 },
        activity: { idle: false, tabVisible: document.visibilityState !== "hidden" },
      }),
      onGameEvent(event, payload) {
        if (!record(payload)) return;
        if (
          event === "game_joined" &&
          payload.gameId === game.gameId &&
          payload.role === "player"
        ) {
          // Chat and the board share a socket. Both can receive the same join snapshot.
          if (current && joined && payload.stateVersion === (version ?? 0)) return;
          clearTimeout(timeout);
          pending = undefined;
          joined = true;
          setError("");
          setBusy(true);
          try {
            const restored = payload.state != null;
            if (!restored && (!config || payload.stateVersion !== 0))
              throw Error("The saved game has no starting deck lists.");
            const next = restored
              ? restoreSavedPractice(payload.state, payload.cardsMaps)
              : createPracticeSession(
                  [config!.playerOneDeckText, config!.playerTwoDeckText],
                  config!.seed,
                );
            current?.dispose();
            current = next;
            setEngine(next);
            cursor = practiceHistoryCursor(next);
            version =
              restored && typeof payload.stateVersion === "number" ? payload.stateVersion : null;
            if (restored) setBusy(false);
            else persist("init");
          } catch (reason) {
            lock(reason instanceof Error ? reason.message : "Could not restore the saved game.");
          }
          return;
        }
        if (
          event === "game_recent_history" &&
          payload.gameId === game.gameId &&
          Array.isArray(payload.engineLogs)
        ) {
          setLogs(
            readPublicLogs(payload.engineLogs.map((entry) => (record(entry) ? entry.log : null))),
          );
          return;
        }
        if (!pending || payload.correlationId !== pending) return;
        if (
          event === "push_state:response" &&
          payload.status === "ok" &&
          record(payload.data) &&
          payload.data.gameId === game.gameId &&
          payload.data.stateVersion === (version === null ? 0 : version + 1) &&
          current
        ) {
          clearTimeout(timeout);
          pending = undefined;
          version = payload.data.stateVersion;
          cursor = practiceHistoryCursor(current);
          if (payload.data.matchCompleted === true) {
            window.location.reload();
            return;
          }
          setBusy(!joined);
        } else if (
          event === "move_rejected" &&
          payload.code === "rejected_stale" &&
          version === null
        ) {
          // A second tab can create the initial checkpoint first. Join the saved board.
          lock("Synchronizing saved game…");
          setRevision((n) => n + 1);
        } else if (
          event === "move_rejected" ||
          event === "error" ||
          event === "gateway_error" ||
          event === "push_state:response"
        )
          lock("This move could not be saved. Reopen the last saved position.");
      },
    });
    const off = live.subscribeState((s) => {
      if (!s.authenticated || s.status !== "connected") {
        joined = false;
        setBusy(true);
      }
    });
    live.start();
    return () => {
      clearTimeout(timeout);
      off();
      live.stop();
      handle.release();
      current?.dispose();
      saveRef.current = () => {};
    };
  }, [bootstrap, settings, revision]);
  if (error)
    return (
      <Alert role="alert">
        {error}{" "}
        <Button
          onClick={() => {
            setError("");
            setEngine(undefined);
            setRevision((n) => n + 1);
          }}
        >
          Reopen saved game
        </Button>
      </Alert>
    );
  if (!engine) return <p role="status">Opening saved game…</p>;
  return (
    <Stack gap={0}>
      <PracticeMatch
        session={engine}
        self={false}
        humanSeat={humanSeat}
        strategyId={strategy}
        busy={busy}
        onMove={save}
        previousLogs={logs}
        onExit={() => {
          if (!busy) window.location.assign(matchReturnUrl("lorcana", window.location.search));
        }}
      >
        {bootstrap.viewer.permissions.chat && bootstrap.capabilities.chat && (
          <details>
            <summary>Match chat</summary>
            <LiveMatchChatPanel canSend={!busy} />
          </details>
        )}
        {busy && <span role="status">Synchronizing saved game…</span>}
      </PracticeMatch>
    </Stack>
  );
}

export function SavedPracticeResult({ bootstrap }: { bootstrap: LiveMatchBootstrapV1 }) {
  const [engine, setEngine] = useState<Engine>();
  const { game, viewer, match } = bootstrap;
  const seats = [...match.participants].sort((a, b) => a.seat - b.seat);
  const seat = viewer.role === "player" ? seats.findIndex((p) => p.id === viewer.actorId) : -1;
  useEffect(() => {
    if (seat !== 0 && seat !== 1) return;
    try {
      const session = restoreSavedPractice(
        game.view,
        record(game.resources) ? game.resources.cardsMaps : undefined,
      );
      setEngine(session);
      return () => session.dispose();
    } catch {
      setEngine(undefined);
    }
  }, [game, seat]);
  if (!engine || (seat !== 0 && seat !== 1)) return <FinishedGame bootstrap={bootstrap} />;
  const winner = engine.server.getWinner();
  const winnerSeat = engine.clients.findIndex((client) => client.getClientPlayerId() === winner);
  const previousLogs = readPublicLogs(bootstrap.history.engineLogs.map((e) => e.data));
  return (
    <PracticeMatch
      session={engine}
      self={false}
      humanSeat={seat}
      previousLogs={previousLogs}
      onExit={() => window.location.assign(matchReturnUrl("lorcana", window.location.search))}
    >
      <FinishedGame bootstrap={bootstrap} gameWinner={seats[winnerSeat]?.id} />
    </PracticeMatch>
  );
}
