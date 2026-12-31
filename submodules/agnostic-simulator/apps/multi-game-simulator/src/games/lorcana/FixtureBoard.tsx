import { Anchor, Alert, NativeSelect, Stack, Title } from "@mantine/core";
import { getAllCardsByIdSync } from "@tcg/lorcana-cards/cards/sync";
import {
  LORCANA_SIMULATOR_FIXTURE_MANIFEST,
  loadLorcanaFixture,
} from "@tcg/lorcana-cards/fixture-catalog";
import type { LorcanaBoardFixture } from "@tcg/lorcana-cards/simulator-fixtures";
import { DEFAULT_DYNAMIC_CLOCK_CONFIG } from "@tcg/lorcana-engine";
import { LorcanaMultiplayerTestEngine } from "@tcg/lorcana-engine/testing";
import { lorcanaPlayerInteractions } from "@tcg/lorcana-server-adapter/player-interactions";
import {
  INTERACTION_PROTOCOL_VERSION,
  type EngineInteractionView,
  type InteractionSubmission,
} from "@tcg/protocol";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import FixtureDirectory from "../../components/FixtureDirectory";
import { projectLorcanaTable } from "./board-projection";
import { MatchClocks, type SeatPresence } from "./MatchTools";
import { lorcanaPublicLog } from "./public-log";
import { LorcanaTabletop } from "./LorcanaTabletop";

export default function FixtureBoard() {
  const { fixtureId } = useParams();
  if (fixtureId) return <FixtureLoader key={fixtureId} fixtureId={fixtureId} />;
  return (
    <Stack component="main" p="lg">
      <Title order={1}>Lorcana fixtures</Title>
      <Anchor href="/lorcana/simulator/tests/regressions">Regression fixtures</Anchor>
      <FixtureDirectory
        groups={[
          {
            title: "Board fixtures",
            description: "Open a seeded board as either player or as a spectator.",
            items: LORCANA_SIMULATOR_FIXTURE_MANIFEST.map((entry) => [
              entry.name,
              "/lorcana/simulator/fixtures/" + encodeURIComponent(entry.id),
            ]),
          },
        ]}
      />
    </Stack>
  );
}

function FixtureLoader({ fixtureId }: { fixtureId: string }) {
  const [fixture, setFixture] = useState<LorcanaBoardFixture | null>();
  useEffect(() => {
    let active = true;
    void loadLorcanaFixture(fixtureId).then(
      (result) => {
        if (active) setFixture(result ?? null);
      },
      () => {
        if (active) setFixture(null);
      },
    );
    return () => {
      active = false;
    };
  }, [fixtureId]);
  if (fixture === undefined) return <p role="status">Loading fixture…</p>;
  return fixture ? <Fixture fixture={fixture} /> : <p role="alert">Fixture unavailable.</p>;
}

function Fixture({ fixture }: { fixture: LorcanaBoardFixture }) {
  const [engine, setEngine] = useState<LorcanaMultiplayerTestEngine | null>(null);
  const [search, setSearch] = useSearchParams();
  const requestedView = search.get("view");
  const viewer =
    requestedView === "playerTwo" || requestedView === "spectator" ? requestedView : "playerOne";
  const [error, setError] = useState("");
  const [, refresh] = useState(0);
  // ?presence=away|reconnecting|disconnected shows the other seat as a hosted board would,
  // and &clocks gives a fixture without a time control the default clock.
  const shown = search.get("presence");
  const withClocks = search.has("clocks");
  useEffect(() => {
    const engine = LorcanaMultiplayerTestEngine.createWithFixture(
      fixture.playerOne,
      fixture.playerTwo,
      {
        seed: fixture.seed ?? "simulator-default",
        skipPreGame: fixture.skipPreGame ?? true,
        includeSpectator: true,
        validateSync: false,
        timeControl:
          fixture.timeControl ??
          (withClocks ? { mode: "dynamic", config: DEFAULT_DYNAMIC_CLOCK_CONFIG } : undefined),
      },
    );
    setEngine(engine);
    return () => {
      void engine.dispose();
    };
  }, [fixture, withClocks]);
  if (!engine) return <p role="status">Loading fixture…</p>;
  const client =
    viewer === "playerOne"
      ? engine.asLorcanaPlayerOne()
      : viewer === "playerTwo"
        ? engine.asLorcanaPlayerTwo()
        : null;
  const board = (client ?? engine.getEngineForView("spectator")).getBoard();
  const table = projectLorcanaTable(
    board,
    client?.getClientPlayerId() ?? null,
    (id) => getAllCardsByIdSync()[id],
  );
  const view: EngineInteractionView = client
    ? lorcanaPlayerInteractions(client).view
    : {
        gameSlug: "lorcana",
        actorId: "spectator",
        stateVersion: board.stateID,
        protocolVersion: INTERACTION_PROTOCOL_VERSION,
        actions: [],
        status: "waiting",
      };
  function submit(submission: InteractionSubmission) {
    if (!client || !engine) return false;
    const command = lorcanaPlayerInteractions(client).command(submission);
    if (!command) return false;
    const result = engine
      .getServerEngine()
      .dispatch(command.move, client.getClientPlayerId(), command.args);
    setError(result.success ? "" : result.error);
    refresh((n) => n + 1);
    return result.success;
  }
  const presence: SeatPresence[] | undefined =
    shown === "away" || shown === "reconnecting" || shown === "disconnected"
      ? table.table.seats
          .filter((seat) => seat.id !== (client?.getClientPlayerId() ?? table.table.seats[0]?.id))
          .map((seat) => ({
            playerId: seat.id,
            connection: shown === "away" ? "connected" : shown,
            away: shown === "away",
          }))
      : undefined;
  return (
    <LorcanaTabletop
      board={table}
      entries={lorcanaPublicLog(engine.getServerEngine().getMoveLogHistory(), table)}
      view={view}
      disabled={!client}
      submit={submit}
      controls={
        <NativeSelect
          label="View as"
          value={viewer}
          onChange={(event) => {
            const next = new URLSearchParams(search);
            next.set("view", event.currentTarget.value);
            setSearch(next, { replace: true });
            setError("");
          }}
          data={[
            { value: "playerOne", label: "Player 1" },
            { value: "playerTwo", label: "Player 2" },
            { value: "spectator", label: "Spectator" },
          ]}
        />
      }
    >
      {presence && (
        <MatchClocks serverOffset={0} timer={board.timerView} table={table} presence={presence} />
      )}
      {error && <Alert role="alert">{error}</Alert>}
    </LorcanaTabletop>
  );
}
