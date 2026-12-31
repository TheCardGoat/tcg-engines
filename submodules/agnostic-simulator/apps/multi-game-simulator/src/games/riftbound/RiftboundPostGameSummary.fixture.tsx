import { useState } from "react";
import { Button } from "@mantine/core";
import { createManualOpeningFixture } from "./manual-practice";
import { RiftboundPostGameSummary } from "./RiftboundPostGameSummary";
import { RiftboundTabletop } from "./RiftboundTabletop";

/** Synthetic public results; no engine or hosted service is required. */
export function RiftboundPostGameSummaryFixture() {
  const [game, setGame] = useState(1);
  const [state] = useState(() => {
    const board = createManualOpeningFixture();
    return {
      ...board,
      scores: { p1: 8, p2: 6 },
      turn: { ...board.turn, number: 12 },
      terminal: { winnerId: "p1", reason: "concession", endedAt: 1 },
    };
  });
  return (
    <>
      <RiftboundTabletop state={state} viewerId="p1" readOnly />
      <RiftboundPostGameSummary
        key={game}
        state={state}
        viewerId="p1"
        local
        names={{ p1: "Fixture player", p2: "Fixture opponent" }}
        meta={
          <>
            <span>Best of 3 · Game {game}</span>
            <span>Series {game}–0</span>
            <span>Illustrative data</span>
          </>
        }
        matchResult={game === 2 ? { winnerId: "p1", scores: { p1: 2, p2: 0 } } : undefined}
        actions={
          <Button onClick={() => setGame(game === 1 ? 2 : 1)}>
            {game === 1 ? "Prepare next game" : "Play again"}
          </Button>
        }
      />
    </>
  );
}
