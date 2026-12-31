import { Alert, Button, Stack, Text } from "@mantine/core";
import { getAllCardsByIdSync } from "@tcg/lorcana-cards/cards/sync";
import { getSafeAutomatedActionStrategyOption } from "@tcg/lorcana-engine";
import { lorcanaPlayerInteractions } from "@tcg/lorcana-server-adapter/player-interactions";
import type { InteractionSubmission } from "@tcg/protocol";

import { useEffect, useState, type ReactNode } from "react";
import { projectLorcanaTable } from "./board-projection";
import { lorcanaPublicLog } from "./public-log";
import { LorcanaTabletop } from "./LorcanaTabletop";
import type { createPracticeSession } from "./practice-session";

type Session = ReturnType<typeof createPracticeSession>;
export default function PracticeMatch({
  session,
  self,
  humanSeat = 0,
  strategyId,
  onExit,
  busy = false,
  onMove,
  children,
  previousLogs = [],
}: {
  session: Session;
  self: boolean;
  humanSeat?: 0 | 1;
  strategyId?: string;
  onExit: () => void;
  busy?: boolean;
  onMove?: (move: string) => void;
  children?: ReactNode;
  previousLogs?: Parameters<typeof lorcanaPublicLog>[0];
}) {
  const [, refresh] = useState(0);
  const [error, setError] = useState("");
  const actor = session.server.getCurrentActorId();
  const [revealedSeat, revealSeat] = useState(actor);
  const client = self
    ? (session.clients.find((c) => c.getClientPlayerId() === actor) ?? session.clients[0]!)
    : session.clients[humanSeat]!;
  const board = client.getBoard();
  const projection = projectLorcanaTable(
    board,
    client.getClientPlayerId(),
    (id) => getAllCardsByIdSync()[id],
  );
  const { view } = lorcanaPlayerInteractions(client);
  const botTurn =
    !self &&
    actor === session.clients[1 - humanSeat]!.getClientPlayerId() &&
    board.status === "playing";
  useEffect(() => {
    if (!botTurn || busy) return;
    const timer = setTimeout(() => {
      const strategy = getSafeAutomatedActionStrategyOption(strategyId).strategy;
      const result = session.server.takeAutomatedActionForCurrentActor({ strategy });
      if (!result.finalResult.success) setError(result.finalResult.error);
      if (result.finalResult.success) onMove?.("bot");
      refresh((n) => n + 1);
    }, 550);
    return () => clearTimeout(timer);
  }, [botTurn, board.stateID, session, strategyId, busy, onMove]);

  function submit(submission: InteractionSubmission) {
    if (busy) return false;
    const command = lorcanaPlayerInteractions(client).command(submission);
    if (!command) {
      setError("The available actions changed. Choose again.");
      return false;
    }
    const result = session.server.dispatch(command.move, client.getClientPlayerId(), command.args);
    if (result.success) onMove?.(command.move);
    setError(result.success ? "" : result.error);
    refresh((n) => n + 1);
    return result.success;
  }
  if (self && actor && actor !== revealedSeat && board.status !== "finished") {
    const next = projection.table.seats.find((seat) => seat.id === actor);
    return (
      <Stack component="main" p="xl" align="center">
        <h1>Pass to {next?.label}</h1>
        <Button onClick={() => revealSeat(actor)}>Show my hand</Button>
        <Button variant="subtle" onClick={onExit}>
          Leave practice
        </Button>
      </Stack>
    );
  }
  return (
    <LorcanaTabletop
      board={projection}
      entries={lorcanaPublicLog(
        [...previousLogs, ...session.server.getMoveLogHistory()],
        projection,
      )}
      view={view}
      disabled={botTurn || busy}
      submit={submit}
      controls={
        <Button size="xs" disabled={busy} variant="subtle" onClick={onExit}>
          Leave practice
        </Button>
      }
    >
      {children}
      {board.winner && (
        <Text role="status">
          {projection.table.seats.find((s) => s.id === board.winner)?.label} wins
        </Text>
      )}
      {error && (
        <Alert color="red" role="alert">
          {error}
        </Alert>
      )}
      {botTurn && <Text role="status">Opponent is thinking…</Text>}
    </LorcanaTabletop>
  );
}
