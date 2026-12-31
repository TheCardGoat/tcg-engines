import { Button } from "@mantine/core";
import { ReplayForkPositionV1Schema } from "@tcg/game-page-contract/replay-fork";
import { materializeReplayFrameAtCursor } from "@tcg/game-page-contract/replay-materializer";
import {
  loadReplayFromDevice,
  migrateLegacyBrowserReplays,
} from "@tcg/simulator-runtime/replay-library";
import { SimulatorRouteStatus } from "@tcg/simulator-ui";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { playUrl } from "../../runtime/gameRuntimeApi";
import { parseNonNegativeIntegerQuery } from "../../runtime/replayQuery";
import { record } from "./hosted-table";
import { restoreLorcanaFork } from "./replay-fork";
import PracticeMatch from "./PracticeMatch";

/** A 404 also answers signed-out and non-participant viewers, so it keeps the sign-in hint. */
export function forkErrorMessage(status: number, problem: unknown): string {
  if (status !== 404 && record(problem) && typeof problem.message === "string")
    return problem.message;
  return status >= 500
    ? "The checkpoint could not be loaded. Try again."
    : "Sign in as a match participant and select a saved position before the game ends.";
}

async function loadFork(gameId: string, cursor: number, device: boolean, signal: AbortSignal) {
  if (device) {
    await migrateLegacyBrowserReplays();
    const recording = await loadReplayFromDevice("lorcana", gameId);
    if (!recording || recording.replay.gameId !== gameId || cursor >= recording.replay.steps.length)
      throw new Error("No saved continuation at this step on this device.");
    const { state, resources } = materializeReplayFrameAtCursor(recording, cursor);
    return { state, cardsMaps: record(resources) ? resources.cardsMaps : undefined };
  }
  const response = await fetch(
    playUrl("lorcana", `/replays/${encodeURIComponent(gameId)}/fork?step=${cursor}`),
    {
      credentials: "include",
      headers: { Accept: "application/json" },
      signal,
    },
  );
  if (!response.ok) {
    const problem: unknown = await response.json().catch(() => null);
    throw new Error(forkErrorMessage(response.status, problem));
  }
  const frame = ReplayForkPositionV1Schema.parse(await response.json());
  if (frame.gameType !== "lorcana" || frame.gameId !== gameId || frame.cursor !== cursor)
    throw new Error("The checkpoint does not match this replay position.");
  return frame.state;
}

export default function ReplayForkPage() {
  const { gameId = "" } = useParams();
  const [query] = useSearchParams();
  const cursor = parseNonNegativeIntegerQuery(query.get("step")) ?? 0;
  const humanSeat = query.get("side") === "playerTwo" ? 1 : 0;
  const device = query.get("source") === "device";
  const navigate = useNavigate();
  const back = `/lorcana/simulator/replay/${encodeURIComponent(gameId)}?step=${cursor}${device ? "&source=device" : ""}`;
  const [session, setSession] = useState<ReturnType<typeof restoreLorcanaFork>>();
  const [error, setError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    let active: ReturnType<typeof restoreLorcanaFork> | undefined;
    setSession(undefined);
    setError("");
    void loadFork(gameId, cursor, device, abort.signal)
      .then((frame) => {
        if (abort.signal.aborted) return;
        active = restoreLorcanaFork(frame);
        setSession(active);
      })
      .catch((e) => {
        if (!abort.signal.aborted)
          setError(e instanceof Error ? e.message : "Could not restore the game.");
      });
    return () => {
      abort.abort();
      active?.dispose();
    };
  }, [gameId, cursor, device, humanSeat]);
  if (!session)
    return (
      <SimulatorRouteStatus
        title={error ? "Fork unavailable" : "Opening replay fork"}
        message={error}
        action={
          <Button component={Link} to={back}>
            Back to replay
          </Button>
        }
      />
    );
  return (
    <PracticeMatch
      session={session}
      self={false}
      humanSeat={humanSeat}
      onExit={() => navigate(back)}
    />
  );
}
