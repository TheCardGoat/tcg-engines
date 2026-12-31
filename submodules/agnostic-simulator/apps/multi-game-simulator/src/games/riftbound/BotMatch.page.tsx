import { cardMotionMs } from "@tcg/simulator-runtime/animation";
import { createModuleWorker } from "../../simulator/bot/module-worker";
import workerUrl from "./review-decision.worker.ts?worker&url";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  NativeSelect,
  NumberInput,
  Stack,
  Text,
} from "@mantine/core";
import { victoryScore, type Action, type PlayerId } from "@tcg/riftbound-engine";
import { useReducedMotion } from "@mantine/hooks";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { useAutomatedPresentation } from "./use-automated-presentation";
import { useBackgroundBot } from "../../simulator/bot/use-background-bot";
import { RiftboundTabletop } from "./RiftboundTabletop";
import { BotReviewPanel } from "./BotReviewPanel";
import { motion } from "motion/react";
import { reportManualMotion } from "./manual-motion-diagnostics";
import { riftboundDecider } from "./practice";
import {
  advanceBotMatch,
  advanceBotPayment,
  presentedBotFrame,
  BOT_MATCH_ACTION_LIMIT,
  botEventLabel,
  botObjectLabel,
  createBotMatch,
  exportBotMatch,
  seekBotMatch,
  type BotMatch,
} from "./bot-match";
import { ActivePracticeDecks, PracticeDeckSelectors } from "./PracticeDeckSelectors";
import {
  DEFAULT_PRACTICE_DECKS,
  resolvePracticeDecks,
  type PracticeDeckSelection,
} from "./practice-decks";
import { createReviewBot, REVIEW_POLICY, type ReviewDecision } from "./review-decision";
import "./bot-match.css";

const createBotWorker = () => createModuleWorker(workerUrl);

/** Local engine inspection only. Both seats are controlled by bots. */
export function RiftboundBotMatchPage() {
  const reduced = useReducedMotion();
  const { settings } = useSimulatorSettings();
  const [animate, setAnimate] = useState(true);
  const [generation, setGeneration] = useState(0);
  const [decks, setDecks] = useState<PracticeDeckSelection>(DEFAULT_PRACTICE_DECKS);
  const [seed, setSeed] = useState<string | number>(17);
  const [match, setMatch] = useState(() => createBotMatch(17, undefined, REVIEW_POLICY));
  const [showPaymentSteps, setShowPaymentSteps] = useState(false);
  const workerKey = useMemo(
    () => ({ config: match.session.config, showPaymentSteps }),
    [match.session.config, showPaymentSteps],
  );
  const decide = useMemo(() => createReviewBot({ groupPayments: !showPaymentSteps }), [workerKey]);
  const current = useRef(match);
  current.current = match;
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [delay, setDelay] = useState("750");
  const [viewer, setViewer] = useState<PlayerId>("p1");
  const presentation = useAutomatedPresentation(match, viewer, false);
  const { review, visible, captureTransitionRef, board, cues } = presentation;
  const [error, setError] = useState<string | null>(null);
  const frame = presentedBotFrame(match);
  const state = frame.state;
  const latest = match.cursor === match.session.revision;
  const atLimit = match.session.revision >= BOT_MATCH_ACTION_LIMIT;
  const ended = Boolean(match.session.state.winner);
  const presentationError = review.steps.find((step) => step.issue)?.issue;
  useEffect(() => {
    if (presentationError) setRunning(false);
  }, [presentationError]);
  const update = (next: BotMatch) => {
    current.current = next;
    setMatch(next);
  };
  const stop = (message: string) => {
    setRunning(false);
    setBusy(false);
    setError(message);
  };
  const commit = ({
    action,
    actions,
    decision,
  }: {
    action: Action;
    actions?: Action[];
    decision?: ReviewDecision["decision"];
  }) => {
    try {
      const next = actions?.length
        ? advanceBotPayment(current.current, actions, match.session.revision)
        : advanceBotMatch(current.current, action, match.session.revision);
      presentation.begin(next, undefined, decision);
      setAnimate(true);
      update(next);
      setBusy(false);
      if (next.session.state.winner || next.session.revision >= BOT_MATCH_ACTION_LIMIT)
        setRunning(false);
    } catch (reason) {
      stop(reason instanceof Error ? reason.message : "The bot action failed.");
    }
  };
  const step = useBackgroundBot({
    identity: match,
    getIdentity: () => current.current,
    workerKey,
    scope: "riftbound-bot-vs-bot",
    enabled:
      latest && !ended && !atLimit && !error && !presentationError && !review.busy && visible,
    auto: running,
    delayMs: Number(delay),
    createWorker: createBotWorker,
    context: () => ({ groupPayments: !showPaymentSteps }),
    input: () => {
      setBusy(true);
      return match.session.state;
    },
    decide,
    commit,
    onError: stop,
  });
  const seek = (cursor: number) => {
    presentation.reset(true);
    setAnimate(false);
    setRunning(false);
    setBusy(false);
    update(seekBotMatch(current.current, cursor));
  };
  const reset = () => {
    setRunning(false);
    setBusy(false);
    try {
      const next = createBotMatch(Number(seed), resolvePracticeDecks(decks), REVIEW_POLICY);
      presentation.reset();
      setGeneration((n) => n + 1);
      setAnimate(true);
      update(next);
      setError(null);
    } catch (reason) {
      stop(reason instanceof Error ? reason.message : "Invalid seed.");
    }
  };
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([exportBotMatch(match, error, review.steps)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `riftbound-bots-${match.session.config.seed}-${match.session.revision}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const resultVisible = Boolean(state.winner) && (!animate || presentation.resultVisible);
  const status = state.winner
    ? resultVisible
      ? `${botObjectLabel(state, state.winner)} wins`
      : "Finishing presentation…"
    : !latest
      ? "Reviewing recorded action"
      : error
        ? "Stopped on error"
        : atLimit
          ? "Action limit reached · game unfinished"
          : busy
            ? "Choosing an action…"
            : running
              ? "Running"
              : "Paused";

  return (
    <div className="riftbound-bot-view">
      {presentation.overlay}
      {state.winner && resultVisible && (
        <motion.div
          className="riftbound-bot-result"
          role="status"
          initial={animate ? { opacity: 0, y: -8 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reduced ? 0 : cardMotionMs("reposition", settings.animationSpeed) / 1000,
          }}
          onAnimationStart={() => {
            if (animate) reportManualMotion("result", "game-result", "started");
          }}
          onAnimationComplete={() => {
            if (animate) reportManualMotion("result", "game-result", "settled");
          }}
        >
          <strong>{botObjectLabel(state, state.winner)} wins</strong>
          <span>
            {state.players.p1.points} – {state.players.p2.points}
          </span>
        </motion.div>
      )}

      <RiftboundTabletop
        key={generation}
        sessionKey={`bots:${generation}:${match.session.config.seed}`}
        animateReadOnly={animate}
        captureTransitionRef={captureTransitionRef}
        state={board}
        feedbackCues={animate ? cues : []}
        viewerId={viewer}
        readOnly
        defaultSidebarOpen
        sidebarExtra={
          <Stack gap="sm" className="riftbound-bot-panel">
            <Group justify="space-between">
              <Text fw={600}>Bot versus bot</Text>
              <Badge variant="light">Local</Badge>
            </Group>
            <ActivePracticeDecks players={match.session.config.players} human={false} />
            <Text size="sm" role="status" aria-live="polite">
              {status}
            </Text>
            <Text size="xs" c="dimmed">
              Action {match.cursor} of {match.session.revision} · Seed {match.session.config.seed}
            </Text>
            <Group gap="xs" grow>
              <Button
                disabled={ended || atLimit || Boolean(error) || Boolean(presentationError)}
                onClick={() => {
                  if (running) {
                    setRunning(false);
                    setBusy(false);
                  } else {
                    if (!latest)
                      update(seekBotMatch(current.current, current.current.session.revision));
                    setRunning(true);
                  }
                }}
              >
                {running ? "Pause" : "Run"}
              </Button>
              <Button
                variant="light"
                disabled={
                  running ||
                  busy ||
                  review.busy ||
                  !visible ||
                  Boolean(presentationError) ||
                  (latest && (ended || atLimit || Boolean(error)))
                }
                onClick={() => (latest ? step() : seek(match.cursor + 1))}
              >
                Next action
              </Button>
            </Group>

            <Group gap="xs" grow>
              <Button
                variant="default"
                disabled={review.busy || match.cursor === 0}
                onClick={() => seek(match.cursor - 1)}
              >
                Previous
              </Button>
              <Button
                variant="default"
                disabled={review.busy || latest}
                onClick={() => seek(match.session.revision)}
              >
                Latest
              </Button>
            </Group>
            <NativeSelect
              label="Action interval"
              value={delay}
              onChange={(event) => setDelay(event.currentTarget.value)}
              data={[
                { value: "1500", label: "Slow · 1.5 s" },
                { value: "750", label: "Normal · 0.75 s" },
                { value: "100", label: "Fast · 0.1 s" },
              ]}
            />
            <Checkbox
              label="Show individual payment steps"
              description="For debugging. Normal play pays and plays the card together."
              checked={showPaymentSteps}
              disabled={running || busy || review.busy}
              onChange={(event) => setShowPaymentSteps(event.currentTarget.checked)}
            />
            <NativeSelect
              disabled={review.busy || busy || running}
              label="Board view"
              value={viewer}
              onChange={(event) => {
                if (event.currentTarget.value === "p1" || event.currentTarget.value === "p2") {
                  presentation.reset(true);
                  setAnimate(false);
                  setViewer(event.currentTarget.value);
                }
              }}
              data={[
                { value: "p1", label: "Bot 1 hand" },
                { value: "p2", label: "Bot 2 hand" },
              ]}
            />
            {presentationError && (
              <Alert color="red" title="Presentation review stopped">
                {presentationError} Export the trace before starting another game.
              </Alert>
            )}
            <Text size="xs">
              {review.busy ? "Waiting for presentation…" : "Presentation ready"} · interval starts
              after motion settles.
            </Text>
            <BotReviewPanel match={match} recorder={review} viewer={viewer} />
            {error && (
              <Alert color="red" title="Run stopped">
                <Text size="sm">{error}</Text>
                <Button size="xs" variant="subtle" onClick={() => setError(null)}>
                  Clear error
                </Button>
              </Alert>
            )}
            {atLimit && !ended && (
              <Alert color="yellow">
                No winner was recorded. Export the trace before starting another game.
              </Alert>
            )}
            <dl className="riftbound-bot-facts">
              <dt>Turn</dt>
              <dd>
                {state.turn} · {botObjectLabel(state, state.turnPlayer)}
              </dd>
              <dt>Phase</dt>
              <dd>
                {state.phase}
                {state.phase === "start" && state.startPhase ? ` · ${state.startPhase}` : ""}
              </dd>
              <dt>Decision</dt>
              <dd>
                {state.winner
                  ? "Game ended"
                  : `${botObjectLabel(state, riftboundDecider(state))} · ${state.prompt?.type ?? "priority"}`}
              </dd>
              <dt>Score</dt>
              <dd>
                Bot 1: {state.players.p1.points} · Bot 2: {state.players.p2.points} /{" "}
                {victoryScore(state)}
              </dd>
              <dt>Showdown</dt>
              <dd>
                {state.showdown
                  ? `${botObjectLabel(state, state.showdown.location)} · ${state.showdown.combat ? "combat" : "open"}`
                  : "None"}
              </dd>
            </dl>
            <section aria-label="Selected action">
              <Text size="sm" fw={600}>
                {frame.actor ? `${botObjectLabel(state, frame.actor)} · ` : ""}
                {frame.label}
              </Text>
              {frame.events.length ? (
                <ol className="riftbound-bot-events">
                  {frame.events.map((event) => (
                    <li key={event.sequence}>{botEventLabel(state, event)}</li>
                  ))}
                </ol>
              ) : (
                <Text size="xs" c="dimmed">
                  No engine events for this action.
                </Text>
              )}
            </section>
            <details>
              <summary>
                Chain and pending effects ({state.chain.length + state.triggers.length})
              </summary>
              {state.chain.length === 0 && state.triggers.length === 0 && (
                <Text size="sm">No pending effects.</Text>
              )}
              {state.chain.map((entry) => (
                <Text size="sm" key={entry.id}>
                  {botObjectLabel(state, entry.controller)} ·{" "}
                  {botObjectLabel(state, entry.source.id)}
                </Text>
              ))}
              <Text size="xs">Pending triggers: {state.triggers.length}</Text>
              <pre className="riftbound-bot-json">
                {JSON.stringify(
                  {
                    chain: state.chain,
                    triggers: state.triggers,
                    prompt: state.prompt,
                    showdown: state.showdown,
                  },
                  null,
                  2,
                )}
              </pre>
            </details>
            <details>
              <summary>Action history ({match.session.revision})</summary>
              <ol className="riftbound-bot-history">
                {match.frames.map((entry, index) => (
                  <li key={index}>
                    <button
                      type="button"
                      aria-current={match.cursor === index ? "step" : undefined}
                      disabled={review.busy}
                      onClick={() => seek(index)}
                    >
                      {index}. {entry.actor ? `${botObjectLabel(entry.state, entry.actor)} · ` : ""}
                      {entry.label}
                    </button>
                  </li>
                ))}
              </ol>
            </details>
            <details>
              <summary>State details</summary>
              <pre className="riftbound-bot-json">
                {JSON.stringify(
                  { players: state.players, cards: state.cards, battlefields: state.battlefields },
                  null,
                  2,
                )}
              </pre>
            </details>
            <details>
              <summary>Decks and new game</summary>
              <Stack gap="xs" mt="xs">
                <PracticeDeckSelectors value={decks} onChange={setDecks} human={false} />
                <Text size="xs">
                  Both bots use the expert review policy with full information, including hidden
                  cards. Review decisions as well as the resulting board.
                </Text>
                <NumberInput
                  label="Shuffle seed"
                  value={seed}
                  min={1}
                  max={4294967295}
                  allowDecimal={false}
                  onChange={setSeed}
                />
                <Button variant="light" onClick={reset}>
                  Start new game
                </Button>
              </Stack>
            </details>
            <Button variant="default" onClick={download}>
              Export trace
            </Button>
            <Text size="xs" c="dimmed">
              Local trace includes both bots’ private choices. Each step includes one decision and
              all resulting engine events.
            </Text>
          </Stack>
        }
      />
    </div>
  );
}
