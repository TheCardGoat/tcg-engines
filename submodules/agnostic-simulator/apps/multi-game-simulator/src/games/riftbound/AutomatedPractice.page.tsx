import { m } from "../../i18n/messages";
import { getLocale } from "../../paraglide/runtime.js";
import { boardActionDrafts } from "./automated-board-interactions";
import { FileText, Layers, Pause, SkipForward, Flag, ChevronRight } from "lucide-react";
import { RiftboundPracticePreparation } from "./RiftboundPracticePreparation";
import { canCorrectRiftbound, projectGame } from "@tcg/riftbound-engine";
import type { RiftboundCorrectionSession } from "./RiftboundCorrection";
import { RiftboundPostGameSummary } from "./RiftboundPostGameSummary";
import { AnimatePresence } from "motion/react";
import {
  useRiftboundOpening,
  RiftboundOpeningBattlefields,
  openingUndealtBoard,
} from "./RiftboundMatchOpening";
import { createModuleWorker } from "../../simulator/bot/module-worker";
import workerUrl from "./expert-decision.worker.ts?worker&url";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Group, Modal, NumberInput, Select, Stack, Text } from "@mantine/core";
import { type Action, type GameConfig, type MatchState } from "@tcg/riftbound-engine";
import { useBackgroundBot } from "../../simulator/bot/use-background-bot";
import { RiftboundTabletop } from "./RiftboundTabletop";
import { useAutomatedPresentation } from "./use-automated-presentation";
import { usePracticeTakeback } from "./use-practice-takeback";
import { useAutomatedBoard } from "./use-automated-board";
import { projectRiftboundPractice } from "./practice-projection";
import { riftboundDecider } from "./practice";
import { timedExpertDecision } from "./timed-expert-decision";
import { automatedSeatKind } from "./automated-session";
import {
  createRecordedAutomatedMatch,
  advanceRecordedAutomatedMatch,
  advanceRecordedAutomatedPayment,
  exportBotMatch,
} from "./bot-match";

import { PracticeDeckSelectors } from "./PracticeDeckSelectors";
import {
  DEFAULT_PRACTICE_DECKS,
  randomDemoPracticeDecks,
  resolvePracticeDecks,
  type PracticeDeckSelection,
} from "./practice-decks";
import {
  finishExpiredBotSideboarding,
  advanceBotSeries,
  chooseBotSeriesPreparation,
  createBotSeries,
  prepareBotSeries,
  recordBotSeriesGame,
} from "./bot-series";
import { RiftboundPracticeLoading } from "./RiftboundPracticeLoading";
import "./bot-match.css";

const createBotWorker = () => createModuleWorker(workerUrl);

export function RiftboundAutomatedPracticePage() {
  const [initialSeed, setInitialSeed] = useState<number>();
  // Pick once in the browser so server rendering and hydration share the same loading screen.
  useEffect(() => {
    setInitialSeed((crypto.getRandomValues(new Uint32Array(1))[0]! % 2147483647) + 1);
  }, []);
  return initialSeed === undefined ? (
    <RiftboundPracticeLoading />
  ) : (
    <RiftboundAutomatedPracticeGame initialSeed={initialSeed} />
  );
}

function RiftboundAutomatedPracticeGame({ initialSeed }: { initialSeed: number }) {
  const kind = "human-vs-bot";
  const [initialDecks] = useState<PracticeDeckSelection>(() =>
    new URLSearchParams(window.location.search).get("demo") === "1"
      ? randomDemoPracticeDecks()
      : DEFAULT_PRACTICE_DECKS,
  );
  const [configuring, setConfiguring] = useState(false);
  const [setupPending, setSetupPending] = useState(false);
  const [opening, setOpening] = useState(true);
  const [openingField, setOpeningField] = useState<string>();
  const [format, setFormat] = useState("duel");
  const [series, setSeries] = useState<MatchState | undefined>(() =>
    createBotSeries(initialSeed, resolvePracticeDecks(initialDecks), 1),
  );
  const seriesRef = useRef(series);
  seriesRef.current = series;
  const [preparing, setPreparing] = useState(true);
  const seriesGames = useRef<unknown[]>([]);
  const [decks, setDecks] = useState<PracticeDeckSelection>(initialDecks);
  const [battlefields, setBattlefields] = useState<GameConfig["battlefields"]>();
  const [seed, setSeed] = useState<string | number>(initialSeed);
  const validSeed =
    typeof seed === "number" && Number.isInteger(seed) && seed >= 1 && seed <= 2147483647;
  const [generation, setGeneration] = useState(0);
  const [match, setMatch] = useState(() =>
    createRecordedAutomatedMatch(kind, initialSeed, resolvePracticeDecks(initialDecks)),
  );
  const session = match.session;
  // Setup has its own public tableau. Do not show a random placeholder field or
  // cards left in play from the previous game behind the preparation dialog.
  const preparationBoard = useMemo(() => {
    if (!preparing || !series) return undefined;
    const preview = createRecordedAutomatedMatch(
      kind,
      initialSeed,
      [series.registered.p1, series.registered.p2],
      "expert-full-information-v1",
      series.selected.p1 && series.selected.p2
        ? [series.selected.p1, series.selected.p2]
        : undefined,
    );
    return openingUndealtBoard(projectRiftboundPractice(preview.session.state), true);
  }, [preparing, series?.registered, series?.selected, initialSeed]);
  const current = useRef(match);
  current.current = match;
  const [running, setRunning] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLimit, setActionLimit] = useState(40);
  const decider = riftboundDecider(session.state);
  const botTurn = automatedSeatKind(session, decider) === "bot";
  const ended = !!session.state.winner;
  const playing = !series || series.phase === "playing";
  const presentation = useAutomatedPresentation(match);
  const blocked = presentation.busy || !!presentation.issue;
  const takeback = usePracticeTakeback(
    match,
    blocked || !playing || !!session.correctionMode,
    (next) => {
      presentation.reset();
      current.current = next;
      setMatch(next);
      setError(null);
    },
  );
  const options = useMemo(() => {
    if (!playing || botTurn || ended || session.correctionMode) return { actions: [], more: false };
    const actions: Action[] = [];
    for (const action of boardActionDrafts(session.state, "p1")) {
      if (actions.length === actionLimit) return { actions, more: true };
      actions.push(action);
    }
    return { actions, more: false };
  }, [session, actionLimit, botTurn, ended, playing]);
  const commit = (
    source: "human" | "bot",
    action: Action | readonly Action[],
    durationMs?: number,
    automatic = false,
  ) => {
    try {
      if (seriesRef.current && seriesRef.current.phase !== "playing")
        throw new Error("No series game is in progress.");
      const before = current.current;
      const beforeSeries = seriesRef.current;
      const next =
        "type" in action
          ? advanceRecordedAutomatedMatch(current.current, source, action, session.revision)
          : advanceRecordedAutomatedPayment(current.current, source, action, session.revision);
      if (seriesRef.current) {
        const nextSeries = advanceBotSeries(seriesRef.current, current.current, next);
        seriesRef.current = nextSeries;
        setSeries(nextSeries);
      }
      takeback.record(before, next, source, automatic, (restored) => {
        if (beforeSeries) {
          const previous = { ...beforeSeries, game: restored.session.state };
          seriesRef.current = previous;
          setSeries(previous);
        }
      });
      presentation.begin(next, durationMs);
      current.current = next;
      setMatch(next);
      setActionLimit(40);
      setError(null);
      return true;
    } catch (reason) {
      setRunning(false);
      setError(reason instanceof Error ? reason.message : m.the_action_could_not_be_applied());
      return false;
    }
  };
  const openingScene = useRiftboundOpening({
    state: session.state,
    board: presentation.board,
    generation,
    active: opening && !setupPending && !preparing && !ended,
    busy: blocked,
    onMulligan: (action) => commit("human", action),
    captureDeal: () => presentation.captureTransitionRef.current?.(),
    onComplete: () => setOpening(false),
    error: error ?? presentation.issue,
    onRetry: () => {
      if (presentation.issue) presentation.reset();
      setError(null);
      setRunning(true);
    },
  });
  const canStep =
    !setupPending &&
    (!opening || (openingScene.botReady && session.state.phase === "mulligan")) &&
    playing &&
    !session.correctionMode &&
    botTurn &&
    !ended &&
    !error &&
    !blocked &&
    presentation.visible;
  const step = useBackgroundBot({
    identity: session,
    getIdentity: () => current.current.session,
    workerKey: session.config,
    scope: kind,
    enabled: canStep,
    auto: running,
    delayMs: 500,
    createWorker: createBotWorker,
    context: () => null,
    input: () => session.state,
    decide: timedExpertDecision,
    commit: ({ action, durationMs }) => commit("bot", action, durationMs),
    onError: (message) => {
      setError(message);
      setRunning(false);
    },
  });
  const openGame = (next: typeof match) => {
    if (seriesRef.current && seriesGames.current.length < seriesRef.current.results.length)
      seriesGames.current.push(
        JSON.parse(exportBotMatch(current.current, null, presentation.review.steps)),
      );
    presentation.reset();
    setGeneration((value) => value + 1);
    current.current = next;
    setMatch(next);
    setPreparing(false);
    setSetupPending(false);
    setOpening(true);
    setError(null);
    setActionLimit(40);
    setRunning(true);
  };
  const expireSideboard = (base: Parameters<typeof finishExpiredBotSideboarding>[0]) => {
    if (seriesRef.current?.phase !== "sideboarding") return;
    try {
      const next = finishExpiredBotSideboarding(base);
      seriesRef.current = next;
      setSeries(next);
      openGame(recordBotSeriesGame(next));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : m.cannot_continue_after_sideboarding());
    }
  };
  const prepare = (action: Parameters<typeof chooseBotSeriesPreparation>[1]) => {
    if (!seriesRef.current) return false;
    try {
      const next = chooseBotSeriesPreparation(seriesRef.current, action);
      seriesRef.current = next;
      setSeries(next);
      if (next.phase === "playing") openGame(recordBotSeriesGame(next));
      setError(null);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : m.cannot_prepare_this_game());
      return false;
    }
  };
  const download = () => {
    const url = URL.createObjectURL(
      new Blob(
        [
          series
            ? JSON.stringify(
                {
                  schemaVersion: 1,
                  game: "riftbound",
                  mode: "human-vs-bot-series",
                  series,
                  completedGames: seriesGames.current,
                  currentGame: series.game
                    ? JSON.parse(
                        exportBotMatch(
                          match,
                          error ?? presentation.issue ?? null,
                          presentation.review.steps,
                        ),
                      )
                    : null,
                },
                null,
                2,
              )
            : exportBotMatch(match, error ?? presentation.issue ?? null, presentation.review.steps),
        ],
        { type: "application/json" },
      ),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `riftbound-human-${session.config.seed}-${session.revision}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const practiceBattlefieldOverlay =
    setupPending && !configuring ? (
      <RiftboundOpeningBattlefields
        key="battlefields"
        onConfigure={() => setConfiguring(true)}
        fields={session.config.players[0].battlefields}
        selected={openingField}
        onSelect={setOpeningField}
        match={false}
        onConfirm={() => {
          if (!openingField) return;
          openGame(
            createRecordedAutomatedMatch(
              kind,
              session.config.seed,
              session.config.players,
              "expert-full-information-v1",
              [openingField, session.state.battlefields[1]!.cardId],
            ),
          );
        }}
        onRandom={() => openGame(match)}
      />
    ) : null;
  const boardActions = useAutomatedBoard({
    generation,
    state: session.state,
    priorityDisabled:
      !!session.correctionMode ||
      setupPending ||
      preparing ||
      !!openingScene.stage ||
      !playing ||
      ended ||
      presentation.inputBlocked ||
      !!error,
    disabled:
      !!session.correctionMode ||
      setupPending ||
      preparing ||
      !!openingScene.stage ||
      !playing ||
      botTurn ||
      ended ||
      presentation.inputBlocked ||
      !!error,
    actions: options.actions,
    more: options.more,
    onMore: () => setActionLimit((n) => n + 40),
    onAction: (action, options) => commit("human", action, undefined, options?.automatic),
    takeback: takeback.control,
    preserveDamageChoice: takeback.preserveDamageChoice,
    autoPassTimer: true,
    onPayment: (actions) => commit("human", actions),
  });
  const setCorrectionMode = (enabled: boolean) => {
    const latest = current.current;
    if (
      enabled &&
      (!canCorrectRiftbound(latest.session.state) || latest.cursor !== latest.session.revision)
    )
      return;
    const next = { ...latest, session: { ...latest.session, correctionMode: enabled } };
    current.current = next;
    setMatch(next);
    setError(null);
  };
  const correction: RiftboundCorrectionSession = {
    playerValues: projectGame(session.state, "p1").players,
    enabled: !!session.correctionMode,
    disabled: blocked || ended,
    canRequest:
      !setupPending &&
      !preparing &&
      !openingScene.stage &&
      playing &&
      canCorrectRiftbound(session.state) &&
      match.cursor === session.revision,
    request: () => setCorrectionMode(true),
    exit: () => setCorrectionMode(false),
    execute: (command) => commit("human", { type: "manualCorrection", command }),
  };
  const setupControls = (
    <Stack gap="sm" mt="sm">
      <PracticeDeckSelectors
        value={decks}
        onChange={(next) => {
          setDecks(next);
          setBattlefields(undefined);
        }}
        human
      />
      <Select
        label={m.match_format()}
        value={format}
        onChange={(value) => setFormat(value ?? "duel")}
        data={[
          { value: "duel", label: m.single_game() },
          { value: "bo3", label: m.best_of_three() },
        ]}
      />
      <NumberInput
        label={m.shuffle_seed()}
        value={seed}
        min={1}
        max={2147483647}
        allowDecimal={false}
        onChange={setSeed}
        error={!validSeed ? m.enter_a_whole_number_from_1_to_2147483647() : undefined}
      />
      <Button
        disabled={!validSeed}
        onClick={() => {
          if (!validSeed || typeof seed !== "number") return;
          let next;
          try {
            if (format === "bo3" || format === "duel") {
              const nextSeries = createBotSeries(
                seed,
                resolvePracticeDecks(decks),
                format === "bo3" ? 3 : 1,
              );
              presentation.reset();
              setGeneration((value) => value + 1);
              seriesGames.current = [];
              seriesRef.current = nextSeries;
              setSeries(nextSeries);
              setPreparing(true);
              setError(null);
              setRunning(false);
              setOpeningField(undefined);
              setConfiguring(false);
              return;
            }
            next = createRecordedAutomatedMatch(
              kind,
              seed,
              resolvePracticeDecks(decks),
              "expert-full-information-v1",
              battlefields,
            );
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : m.cannot_start_this_game());
            return;
          }
          seriesGames.current = [];
          seriesRef.current = undefined;
          setSeries(undefined);
          openGame(next);
          setSetupPending(!battlefields);
          setOpeningField(undefined);
          setConfiguring(false);
        }}
      >
        {format === "bo3" ? m.start_new_series() : m.start_new_game()}
      </Button>
      <Button component="a" href={getLocale() === "pt-br" ? "?lang=pt-BR" : "?"} variant="subtle">
        {m.choose_another_mode()}
      </Button>
    </Stack>
  );
  const practiceMenu = (
    <Stack gap="sm" className="riftbound-practice-menu">
      <details className="riftbound-menu-status">
        <summary>
          <FileText size={20} aria-hidden="true" />
          {m.match_details()} <ChevronRight size={18} aria-hidden="true" />
        </summary>
        <Text fw={600}>
          {m.you_versus_bot()}
          {series?.bestOf === 3 ? " · Best of three" : " · Single game"}
        </Text>
        {series && (
          <Text fw={600}>
            {m.score_you()} {series.wins.p1} – {series.wins.p2} {m.bot_first_to()}{" "}
            {series.bestOf === 1 ? 1 : 2} {m.wins()}
          </Text>
        )}
        {series && (
          <Text size="sm">
            {m.game_label()}{" "}
            {series.phase === "playing" || preparing
              ? series.results.length + 1
              : series.results.length || 1}
          </Text>
        )}
        <Text size="xs">
          {m.action()} {session.revision} {m.turn()} {session.state.turn}
        </Text>
        <Text size="sm" role="status">
          {preparing
            ? m.prepare_the_next_game()
            : series?.phase === "finished" && !presentation.busy
              ? m.value1_won_the_series({ value1: series.winner === "p1" ? m.you() : m.bot() })
              : presentation.busy && (botTurn || ended || presentation.inputBlocked)
                ? m.finishing_presentation()
                : ended
                  ? m.value1_won({ value1: session.state.winner === "p1" ? m.you() : m.bot() })
                  : botTurn
                    ? running
                      ? m.bot_is_acting()
                      : m.bot_paused()
                    : m.your_decision()}
        </Text>
        {playing && !ended && (
          <Text size="sm">
            {session.state.turnPlayer === "p1" ? m.your_turn() : m.bot_turn()}
            {session.state.showdown ? " · Showdown" : ""}
            {session.state.chain.length ? ` · Chain: ${session.state.chain.length}` : ""}
          </Text>
        )}
        <Button variant="default" onClick={download}>
          {m.export_trace()}
        </Button>
        <Text size="xs">
          {m.local_diagnostic_trace_includes_both_players_private_cards_and_choices()}
        </Text>
        <Text size="xs">{m.expert_full_information_the_bot_can_read_both_hands_decks()}</Text>
      </details>
      <details className="riftbound-menu-decks">
        <summary>
          <Layers size={20} aria-hidden="true" />
          {m.decks_and_new_game()} <ChevronRight size={18} aria-hidden="true" />
        </summary>
        {!configuring && setupControls}
      </details>
      <section className="riftbound-menu-bot">
        <h3>{m.bot_controls()}</h3>
        <Group>
          <Button
            className="riftbound-bot-toggle"
            role="switch"
            aria-label={m.pause_bot()}
            aria-checked={!running}
            variant="light"
            disabled={!playing || ended}
            onClick={() => setRunning((value) => !value)}
          >
            <Pause size={20} aria-hidden="true" />
            <span>{m.pause_bot()}</span>
            <span className="riftbound-switch-track" aria-hidden="true" />
          </Button>
          <Button variant="light" disabled={running || !canStep} onClick={step}>
            <SkipForward size={20} aria-hidden="true" />
            {m.next_bot_action()}
          </Button>
        </Group>
      </section>
      {playing && !ended && (
        <Button
          className="riftbound-menu-concede"
          color="red"
          variant="subtle"
          disabled={blocked}
          onClick={() => commit("human", { type: "concede" })}
        >
          <Flag size={20} aria-hidden="true" />
          {m.concede()}
        </Button>
      )}
      <footer className="riftbound-menu-footer">
        {m.game_label()} {series ? series.results.length + 1 : 1} {m.turn()} {session.state.turn}
      </footer>
    </Stack>
  );
  const nextGame = () => {
    if (!series) return;
    const next = prepareBotSeries(series);
    seriesRef.current = next;
    setSeries(next);
    setPreparing(true);
    setOpeningField(undefined);
  };
  return (
    <div
      className="riftbound-bot-view"
      data-opening-stage={setupPending || preparing ? "setup" : openingScene.stage}
    >
      <Modal
        opened={configuring}
        onClose={() => setConfiguring(false)}
        title={m.decks_and_new_game()}
        closeButtonProps={{ "aria-label": m.close_match_configuration() }}
      >
        {configuring && setupControls}
      </Modal>
      <AnimatePresence initial={false}>
        {practiceBattlefieldOverlay}
        {preparing && series && (
          <RiftboundPracticePreparation
            key={`preparation:${generation}:${series.results.length}`}
            series={series}
            onExpire={expireSideboard}
            onPrepare={prepare}
            error={error}
            onPractice={() => {
              seriesRef.current = undefined;
              setSeries(undefined);
              setPreparing(false);
              setSetupPending(true);
              setOpeningField(undefined);
            }}
          />
        )}
        {!setupPending && openingScene.overlay}
      </AnimatePresence>
      {!setupPending && !preparing && presentation.renderOverlay(boardActions.staging)}
      {ended && !preparing && (
        <RiftboundPostGameSummary
          key={`result:${generation}`}
          state={presentation.board}
          viewerId="p1"
          names={{ p1: m.you(), p2: m.bot() }}
          endReason={session.actions.at(-1)?.action.type === "concede" ? "concession" : undefined}
          local
          ready={presentation.resultVisible && !blocked && !configuring}
          matchResult={
            series?.phase === "finished"
              ? { winnerId: series.winner, scores: series.wins }
              : undefined
          }
          meta={
            series && (
              <>
                <span>
                  {m.best_of()} {series.bestOf}
                </span>
                <span>
                  {m.game_label()} {series.results.length}
                </span>
                <span>
                  {m.series()} {series.wins.p1}–{series.wins.p2}
                </span>
              </>
            )
          }
          actions={
            <>
              {(series?.phase === "selectBattlefields" || series?.phase === "sideboarding") && (
                <Button onClick={nextGame}>{m.prepare_next_game()}</Button>
              )}
              {(!series || series.phase === "finished") && (
                <Button onClick={() => setConfiguring(true)}>{m.play_again()}</Button>
              )}
            </>
          }
        />
      )}
      <div inert={preparing || undefined} aria-hidden={preparing || undefined}>
        <RiftboundTabletop
          // Reset the match menu with the board, even when reusing the same seed.
          key={generation}
          state={
            preparationBoard ??
            (setupPending ? openingUndealtBoard(presentation.board) : openingScene.board)
          }
          animateReadOnly
          openingSelection={openingScene.selection}
          openingStage={openingScene.stage}
          captureTransitionRef={presentation.captureTransitionRef}
          feedbackCues={
            setupPending ||
            preparing ||
            ["arrive", "identities", "dock", "deal"].includes(openingScene.stage ?? "")
              ? []
              : presentation.cues
          }
          viewerId="p1"
          readOnly
          boardInteraction={boardActions.interaction}
          gameSettings={boardActions.settings}
          botPlayback={
            playing && !setupPending && !preparing && !ended && !session.correctionMode
              ? { automatic: running, canStep, onStep: step, onAutomaticChange: setRunning }
              : undefined
          }
          correction={correction}
          boardControls={
            !setupPending && !preparing && !openingScene.stage ? (
              <>
                {boardActions.controls}
                {(error || presentation.issue) && (
                  <Alert className="riftbound-board-error" color="red" title={m.practice_stopped()}>
                    {error ?? presentation.issue}
                    <Button
                      onClick={() => {
                        if (presentation.issue) presentation.reset();
                        setError(null);
                        setRunning(true);
                      }}
                    >
                      {m.retry()}
                    </Button>
                  </Alert>
                )}
                {series?.phase === "selectBattlefields" &&
                  !blocked &&
                  presentation.resultVisible && (
                    <Button
                      className="riftbound-next-game"
                      onClick={() => {
                        const next = prepareBotSeries(series);
                        seriesRef.current = next;
                        setSeries(next);
                        setPreparing(true);
                        setOpeningField(undefined);
                      }}
                    >
                      {m.prepare_next_game()}
                    </Button>
                  )}
              </>
            ) : null
          }
          sidebarExtra={practiceMenu}
        />
      </div>
    </div>
  );
}
