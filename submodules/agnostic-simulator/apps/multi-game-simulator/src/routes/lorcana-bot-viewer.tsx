import { StandaloneSimulatorProviders } from "../simulator/providers/StandaloneSimulatorProviders";
import { Alert, Button, Group, NativeSelect, Stack } from "@mantine/core";
import {
  readStoredAutomatedMatchConfig,
  AutomatedMatchPlaybackController,
  buildPresentedDecisionTrace,
  type PresentedDecisionCandidate,
} from "@tcg/lorcana-bot-lab";
import { getAllCardsByIdSync } from "@tcg/lorcana-cards/cards/sync";
import { createPlayerId } from "@tcg/lorcana-engine";
import { INTERACTION_PROTOCOL_VERSION } from "@tcg/protocol";
import { useEffect, useState } from "react";
import { projectLorcanaTable } from "../games/lorcana/board-projection";
import { LorcanaTabletop } from "../games/lorcana/LorcanaTabletop";
import { lorcanaPublicLog } from "../games/lorcana/public-log";

const setup = "/lorcana/simulator/bot-vs-bot";

function Candidate({ candidate }: { candidate: PresentedDecisionCandidate }) {
  return (
    <section>
      <strong>{candidate.family}</strong> · {candidate.stableKey}
      {candidate.policyDecision && (
        <p>
          {candidate.policyDecision} · {candidate.policyReason}
        </p>
      )}
      <dl>
        {candidate.fields.map((field) => (
          <div key={field.key}>
            <dt>{field.label}</dt>
            <dd>{field.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function LorcanaBotViewer() {
  return (
    <StandaloneSimulatorProviders>
      <LorcanaBotViewerContent />
    </StandaloneSimulatorProviders>
  );
}

function LorcanaBotViewerContent() {
  const [controller, setController] = useState<AutomatedMatchPlaybackController>();
  const [, refresh] = useState(0);
  const [error, setError] = useState("");
  const [view, setView] = useState("playerOne");
  useEffect(() => {
    const config = readStoredAutomatedMatchConfig();
    if (!config) {
      window.location.replace(setup);
      return;
    }
    let active = true;
    let cleanup: (() => void) | undefined;
    void AutomatedMatchPlaybackController.create(config)
      .then((next) => {
        if (!active) {
          next.dispose();
          return;
        }
        const unsubscribe = next.subscribe(() => refresh((n) => n + 1));
        cleanup = () => {
          unsubscribe();
          next.dispose();
        };
        setController(next);
      })
      .catch((reason) => {
        if (active)
          setError(reason instanceof Error ? reason.message : "Could not load the match.");
      });
    return () => {
      active = false;
      cleanup?.();
    };
  }, []);
  if (error)
    return (
      <Alert role="alert">
        {error} <a href={setup}>Back to setup</a>
      </Alert>
    );
  if (!controller) return <p role="status">Loading bot match…</p>;
  const engine = controller.engine;
  const client =
    view === "playerOne"
      ? engine.asLorcanaPlayerOne()
      : view === "playerTwo"
        ? engine.asLorcanaPlayerTwo()
        : null;
  const board = (client ?? engine.getEngineForView("spectator")).getBoard();
  const table = projectLorcanaTable(
    board,
    client?.getClientPlayerId() ?? null,
    (id) => getAllCardsByIdSync()[id],
  );
  const playback = controller.getPlaybackState();
  const status = controller.getStatusSnapshot();
  const trace = buildPresentedDecisionTrace(playback.lastTrace);
  const ended = playback.mode === "complete" || playback.mode === "error";
  return (
    <LorcanaTabletop
      board={table}
      view={{
        gameSlug: "lorcana",
        actorId: "spectator",
        stateVersion: board.stateID,
        protocolVersion: INTERACTION_PROTOCOL_VERSION,
        actions: [],
        status: "waiting",
      }}
      disabled
      submit={() => false}
      entries={lorcanaPublicLog(engine.getServerEngine().getMoveLogHistory(), table)}
      controls={
        <Stack gap="xs">
          <Group>
            <Button
              size="xs"
              onClick={() => controller.step()}
              disabled={ended || playback.mode === "running"}
            >
              Step
            </Button>
            <Button
              size="xs"
              onClick={() => (playback.mode === "running" ? controller.pause() : controller.play())}
              disabled={ended}
            >
              {playback.mode === "running" ? "Pause" : "Play"}
            </Button>
            <a href={setup}>Back to setup</a>
          </Group>
          <Group>
            <NativeSelect
              label="Speed"
              value={playback.speedMs}
              onChange={(event) => controller.setSpeed(Number(event.currentTarget.value))}
              data={[
                { value: "250", label: "Fast" },
                { value: "800", label: "Balanced" },
                { value: "1400", label: "Slow" },
              ]}
            />
            <NativeSelect
              label="View as"
              value={view}
              onChange={(event) => setView(event.currentTarget.value)}
              data={[
                { value: "playerOne", label: "Player 1" },
                { value: "playerTwo", label: "Player 2" },
                { value: "spectator", label: "Spectator" },
              ]}
            />
          </Group>
          <p role="status">
            {playback.mode} · {status.actionsExecuted} actions · Turn {status.turnNumber} ·{" "}
            {status.phase ?? status.gameSegment} {status.step}{" "}
            {status.winner ? "· Winner " + status.winner : status.priorityPlayer}
          </p>
          <details>
            <summary>Bot decisions</summary>
            <p>Seed {controller.config.seed}</p>
            {["player_one", "player_two"].map((id, i) => (
              <p key={id}>
                Player {i + 1} · {controller.getResolvedStrategyOption(createPlayerId(id))?.label}
              </p>
            ))}
            {trace && (
              <>
                <p>
                  {playback.lastTrace?.actorId} · {trace.diagnosticCount} diagnostics{" "}
                  {trace.fallbackTaken}
                </p>
                {trace.selectedCandidate && (
                  <>
                    <h3>Selected action</h3>
                    <Candidate candidate={trace.selectedCandidate} />
                  </>
                )}
                <h3>Top candidates</h3>
                {trace.topCandidates.map((c) => (
                  <Candidate candidate={c} key={c.stableKey} />
                ))}
              </>
            )}
          </details>
          {playback.error && <Alert role="alert">{playback.error}</Alert>}
        </Stack>
      }
    />
  );
}
