import { OnePieceCardFace } from "../components/OnePieceCardFace";
import { createModuleWorker } from "../../../simulator/bot/module-worker";
import demoBotWorkerUrl from "../bot-decision.worker.ts?worker&url";
import { ONE_PIECE_PRECONSTRUCTED_DECKS } from "@tcg/op-cards";
import { pickDemoDeck } from "../../../simulator/random-demo-deck";
import { useBackgroundBot } from "../../../simulator/bot/use-background-bot";
import { decideOnePieceBot, practiceDecisionSeat } from "../bot-decision";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimationInteractionBoundary, createSimulatorAnimationScope } from "@tcg/simulator-ui";
import type { MatchState } from "@tcg/op-engine/practice-st01";

import { buildOnePieceBoardFromState } from "../data/projectVisualFixture.ts";
import { OnePiecePracticeTable } from "../components/OnePiecePracticeTable";
import { useSimulatorAudio } from "../../../simulator/audio";
import { useSimulatorSettings } from "../../../simulator/settings";
import { useRegisterSimulatorDebugExportSource } from "../../../simulator/debug-export/SimulatorDebugExportContext";
import { LocalSimulatorDebugHistoryRecorder } from "../../../simulator/debug-export/local-debug-history";
import { onePieceAnimationsToAnimationPlan } from "../animation/onePieceAnimationAdapter.ts";
import classes from "./FixtureRoutes.module.css";
import { practiceModeFromSearch, type PracticeMode } from "../../../simulator/practiceMode.ts";

const HUMAN_SEAT = "south";
const BOT_SEAT = "north";
const botWorkerKey = {};
const createBotWorker = () => createModuleWorker(demoBotWorkerUrl);
const SETUP_TIMEOUT_MS = 30_000;
const OnePieceAnimation = createSimulatorAnimationScope<MatchState>();

type PracticeEngine = typeof import("@tcg/op-engine/practice-st01");
type PracticeCommand = Parameters<PracticeEngine["applyCommand"]>[1];

function createInitialPracticeState(engine: PracticeEngine, mode: PracticeMode): MatchState {
  const player = (playerName: string) => {
    const deck = pickDemoDeck(ONE_PIECE_PRECONSTRUCTED_DECKS);
    return {
      playerName,
      leaderCardId: deck.leaderCardId,
      mainDeck: deck.mainDeck.flatMap((entry) => Array<string>(entry.quantity).fill(entry.cardId)),
      donDeckCount: 10,
    };
  };
  // The engine deals Life only after the opening hands are finalized (CR 5-2-1-7).
  return engine.createMatch({
    ...engine.createSt01MirrorPracticeConfig({
      firstPlayer: HUMAN_SEAT,
      seed: crypto.randomUUID(),
    }),
    players:
      mode === "self"
        ? { south: player("Player 1"), north: player("Player 2") }
        : { south: player("You"), north: player("Practice Bot") },
  });
}

export function OnePiecePracticePage() {
  const [searchParams] = useSearchParams();
  const mode = practiceModeFromSearch(searchParams);
  return <PracticeLoader key={mode} mode={mode} />;
}

function PracticeLoader({ mode }: { mode: PracticeMode }) {
  const [session, setSession] = useState<{
    engine: PracticeEngine;
    initialState: MatchState;
  } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void import("@tcg/op-engine/practice-st01")
      .then((engine) => {
        if (!cancelled)
          setSession({ engine, initialState: createInitialPracticeState(engine, mode) });
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : String(error));
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  if (loadError) {
    return (
      <main className={classes.page}>
        <p className={classes.eyebrow}>Practice</p>
        <h1>Unable to load ST-01 mirror practice</h1>
        <p>{loadError}</p>
      </main>
    );
  }
  if (!session) {
    return (
      <main className={classes.page}>
        <p className={classes.eyebrow}>Practice</p>
        <h1>Loading ST-01 mirror practice</h1>
      </main>
    );
  }
  return <OnePiecePracticeSession {...session} mode={mode} />;
}

function OnePiecePracticeSession({
  engine,
  initialState,
  mode,
}: {
  readonly engine: PracticeEngine;
  readonly initialState: MatchState;
  readonly mode: PracticeMode;
}) {
  const { scheduleAnimationSteps, cancelScheduledCues } = useSimulatorAudio();
  const { settings } = useSimulatorSettings();
  const debugHistory = useMemo(
    () =>
      new LocalSimulatorDebugHistoryRecorder(
        {
          slug: "one-piece",
          gameId: "one-piece-local-practice",
          matchId: "st01-mirror-practice",
          environment: "development",
          ...(import.meta.env.VITE_GIT_SHA ? { releaseSha: import.meta.env.VITE_GIT_SHA } : {}),
        },
        initialState,
      ),
    [initialState],
  );
  useRegisterSimulatorDebugExportSource(debugHistory);
  const projection = useMemo(
    () => ({
      getEntity(state: MatchState, entityId: string) {
        return (
          buildBoard(state, practiceViewer(state, mode), mode).entities.find(
            (entity) => entity.id === entityId,
          ) ?? hiddenOnePieceEntity(entityId)
        );
      },
      getZone(state: MatchState, ref: { kind: "zone"; id: string }) {
        return (
          buildBoard(state, practiceViewer(state, mode), mode).table.zones.find(
            (zone) => zone.id === ref.id,
          ) ?? null
        );
      },
    }),
    [mode],
  );
  return (
    <OnePieceAnimation.Root
      sessionKey="one-piece:practice:st01"
      initialState={initialState}
      initialVersion={stateVersionOf(initialState)}
      projection={projection}
      entityRenderer={OnePieceCardFace}
      viewerSeatId="player"
      animationSpeed={settings.animationSpeed}
      onScheduleAudio={scheduleAnimationSteps}
      onCancelAudio={cancelScheduledCues}
    >
      <OnePiecePracticeBoard debugHistory={debugHistory} engine={engine} mode={mode} />
    </OnePieceAnimation.Root>
  );
}

function OnePiecePracticeBoard({
  debugHistory,
  engine,
  mode,
}: {
  readonly debugHistory: LocalSimulatorDebugHistoryRecorder;
  readonly engine: PracticeEngine;
  readonly mode: PracticeMode;
}) {
  const snapshot = OnePieceAnimation.useState();
  const { enqueue } = OnePieceAnimation.useActions();
  const gate = OnePieceAnimation.useCommandGate();
  const state = snapshot.authoritativeState;
  const presentationState = snapshot.presentationState ?? state;

  const [moveError, setMoveError] = useState<string | null>(null);
  const applyCommand = useCallback(
    (command: PracticeCommand) => {
      if (!state || !gate.canDispatch()) return false;
      const outcome = engine.applyCommand(state, command);
      if (!outcome.accepted) {
        setMoveError(outcome.reason ?? "This move is no longer available.");
        return false;
      }
      setMoveError(null);
      const version = stateVersionOf(outcome.state);
      debugHistory.record({
        stateAfter: outcome.state,
        stateVersion: version,
        turnNumber: turnNumberOf(outcome.state),
        actorId: command.seat,
        moveId: command.type,
        commandId: `one-piece:${version}`,
        input: command,
        processedCommand: command,
        timestamp: Date.now(),
        domainEvents: outcome.events,
      });
      return enqueue({
        state: outcome.state,
        version,
        // A flight cannot combine a private source and a different viewer's destination.
        plan:
          practiceViewer(state, mode) === practiceViewer(outcome.state, mode)
            ? onePieceAnimationsToAnimationPlan(outcome.animations, `one-piece:${version}`)
            : null,
        source: "local",
      });
    },
    [debugHistory, engine, enqueue, gate, mode, state],
  );

  const decisionSeat = state ? practiceDecisionSeat(state) : null;
  const [botError, setBotError] = useState<string | null>(null);
  useBackgroundBot({
    identity: state,
    getIdentity: () => state,
    workerKey: botWorkerKey,
    scope: mode,
    enabled: Boolean(
      mode === "bot" &&
      state &&
      !gate.isBlocked &&
      (state.status === "setup" || state.status === "active") &&
      decisionSeat === BOT_SEAT,
    ),
    auto: !botError,
    delayMs: state?.status === "setup" ? 300 : 450,
    createWorker: createBotWorker,
    context: () => null,
    input: () => {
      if (!state) throw new Error("No practice state");
      return { state };
    },
    decide: decideOnePieceBot,
    onError: setBotError,
    commit: ({ command }) => {
      if (command && !applyCommand(command)) setBotError("The practice bot's move was rejected.");
    },
  });

  const controlledSeat = state ? practiceViewer(state, mode) : HUMAN_SEAT;
  const board = useMemo(
    () => (presentationState ? buildBoard(presentationState, controlledSeat, mode) : null),
    [controlledSeat, mode, presentationState],
  );
  const actions = useMemo(() => {
    if (!state || gate.isBlocked) return [];
    const legal = engine.getLegalCommands(state, controlledSeat);
    return state.status === "setup" && decisionSeat !== controlledSeat
      ? legal.filter((move) => move.type === "concede")
      : legal;
  }, [controlledSeat, decisionSeat, engine, gate.isBlocked, state]);
  const cardActions = useMemo(
    () => (state && !gate.isBlocked ? engine.getPotentialCardCommands(state, controlledSeat) : []),
    [controlledSeat, engine, gate.isBlocked, state],
  );
  const submitJoKenPoTimeout = useCallback(() => {
    if (!state || state.status !== "setup" || state.setup.joKenPo.winner) return;
    const botChose = state.setup.joKenPo.pendingSeats.includes(BOT_SEAT);
    const winner = botChose ? BOT_SEAT : Math.random() < 0.5 ? HUMAN_SEAT : BOT_SEAT;
    applyCommand({
      type: "resolveJoKenPoTimeout",
      seat: HUMAN_SEAT,
      winner,
      reason: botChose ? "onePlayerTimedOut" : "bothPlayersTimedOut",
      timedOutSeats: botChose ? [HUMAN_SEAT] : [HUMAN_SEAT, BOT_SEAT],
      elapsedMs: SETUP_TIMEOUT_MS,
    });
  }, [applyCommand, state]);

  if (!board || !state) return null;
  return (
    <AnimationInteractionBoundary active={gate.isBlocked}>
      <div data-practice-mode={mode} data-controlled-seat={controlledSeat}>
        {(botError || moveError) && (
          <p role="alert" className={classes.moveError}>
            {moveError ?? botError}
          </p>
        )}
        <OnePiecePracticeTable
          state={state}
          version={stateVersionOf(state)}
          disabled={gate.isBlocked}
          practiceMode={mode}
          controlledSeat={controlledSeat}
          board={board}
          actions={actions}
          cardActions={cardActions}
          onCommand={applyCommand}
          onJoKenPoTimeout={mode === "bot" ? submitJoKenPoTimeout : undefined}
          bugReportContext={{
            gameSlug: "one-piece",
            playerCount: 2,
            turn: board.table.status.turn,
            stateVersion: board.table.status.stateVersion,
            platform: window.innerWidth < 768 ? "mobile" : "desktop",
          }}
        />
      </div>
    </AnimationInteractionBoundary>
  );
}

function practiceViewer(state: MatchState, mode: PracticeMode) {
  return mode === "self" && practiceDecisionSeat(state) === BOT_SEAT ? BOT_SEAT : HUMAN_SEAT;
}

function buildBoard(
  state: MatchState,
  viewer: typeof HUMAN_SEAT | typeof BOT_SEAT,
  mode: PracticeMode,
) {
  return buildOnePieceBoardFromState(state, {
    id: "st01-practice",
    label: "ST-01 mirror practice",
    description:
      mode === "self"
        ? "Control both STARTER DECK -Straw Hat Crew- [ST-01] seats."
        : "You and the practice bot both use STARTER DECK -Straw Hat Crew- [ST-01].",
    logPrefix: "Started ST-01 mirror practice.",
    viewer,
    localSeats: mode === "self",
  });
}

function turnNumberOf(state: MatchState): number {
  return typeof state.turnNumber === "number" ? state.turnNumber : 0;
}

function stateVersionOf(state: MatchState): number {
  return state.eventSequence + state.logSequence + state.capabilitySequence + 1;
}

function hiddenOnePieceEntity(entityId: string) {
  return {
    id: entityId,
    title: "Hidden card",
    subtitle: "Hidden card",
    kind: "card" as const,
    ownerId: entityId.startsWith("player-") ? "player" : "opponent",
    face: "hidden" as const,
    states: ["hidden" as const],
    stats: [],
    traits: [],
  };
}
