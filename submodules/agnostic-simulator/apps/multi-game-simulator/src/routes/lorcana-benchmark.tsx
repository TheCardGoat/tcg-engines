import { boardPressureFixture as fixture } from "@tcg/lorcana-cards/simulator-fixtures";
import { LorcanaMultiplayerTestEngine } from "@tcg/lorcana-engine/testing";
import { useEffect, useState } from "react";

type Timing = { label: string; ms: number };

export default function LorcanaBenchmark() {
  const [engine, setEngine] = useState<LorcanaMultiplayerTestEngine>();
  const [timings, setTimings] = useState<Timing[]>([]);
  useEffect(() => {
    const session = LorcanaMultiplayerTestEngine.createWithFixture(
      fixture.playerOne,
      fixture.playerTwo,
      {
        browserTransport: { mode: "sync" },
        capturePatches: false,
        skipPreGame: true,
        seed: fixture.seed,
      },
    );
    setEngine(session);
    return () => {
      void session.dispose();
    };
  }, []);
  if (!engine) return <p role="status">Loading benchmark…</p>;
  const player = engine.asPlayerOne();
  const moves = player.getAvailableMoves();
  function time(label: string, action: () => void) {
    const start = performance.now();
    action();
    const ms = Number((performance.now() - start).toFixed(1));
    setTimings((previous) => [{ label, ms }, ...previous]);
  }
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6 font-mono">
      <h1>Engine benchmark</h1>
      <p>
        {fixture.name} · Player 1 has {fixture.playerOne.play.length} cards in play. Player 2 has{" "}
        {fixture.playerTwo.play.length}.
      </p>
      <div className="flex flex-wrap gap-2">
        {moves.map((move) => {
          if (move.moveId === "passTurn")
            return (
              <button key={move.moveId} onClick={() => time("passTurn", () => player.passTurn())}>
                Pass Turn
              </button>
            );
          if (move.moveId === "concede") return null;
          if (!["putCardIntoInkwell", "quest", "challenge"].includes(move.moveId))
            return (
              <button disabled key={move.moveId}>
                {move.moveId} (not timed)
              </button>
            );
          return move.selectableCardIds.map((id) => {
            const key = move.moveId + id;
            if (move.moveId === "putCardIntoInkwell")
              return (
                <button key={key} onClick={() => time("ink", () => player.ink(id))}>
                  Ink [{id.slice(-8)}]
                </button>
              );
            if (move.moveId === "quest")
              return (
                <button key={key} onClick={() => time("quest", () => player.quest(id))}>
                  Quest [{id.slice(-8)}]
                </button>
              );
            const defender = player
              .getMoveOptions("challenge", id)
              .find((option) => option.kind === "card");
            return (
              defender?.kind === "card" && (
                <button
                  key={key}
                  onClick={() => time("challenge", () => player.challenge(id, defender.cardId))}
                >
                  Challenge [{id.slice(-8)}] → [{defender.cardId.slice(-8)}]
                </button>
              )
            );
          });
        })}
      </div>
      {!moves.length && <p>No moves available for player one.</p>}
      {timings.length > 0 && (
        <>
          <p>
            Last {timings[0].ms} ms · Average{" "}
            {(timings.reduce((total, t) => total + t.ms, 0) / timings.length).toFixed(1)} ms (
            {timings.length} actions)
          </p>
          <ol reversed>
            {timings.map((t, i) => (
              <li key={timings.length - i}>
                #{timings.length - i} {t.label} · {t.ms} ms
              </li>
            ))}
          </ol>
        </>
      )}
    </main>
  );
}
