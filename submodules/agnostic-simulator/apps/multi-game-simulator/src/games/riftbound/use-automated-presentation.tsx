import { useBoardCaption } from "./use-board-caption";
import { cardMotionMs } from "@tcg/simulator-runtime/animation";
import { warmRiftboundReveals } from "./riftbound-artwork-cache";
import { orderedImpactPlan } from "./ordered-impact-plan";
import { useOrderedImpacts } from "./use-ordered-impacts";
import { preImpactTransfers, capturePreImpactTransfers } from "./pre-impact-transfers";
import { useArrivalFeedback } from "./use-arrival-feedback";
import type { PlayerId } from "@tcg/riftbound-engine";
import type { ReviewDecision } from "./review-decision";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@mantine/hooks";
import { ActionCueBatch } from "@tcg/simulator-presentation/audio/action-cue-batch";
import { observeSimulatorAudioDebug } from "@tcg/simulator-presentation/audio/debug";
import { useSimulatorAudio } from "../../simulator/audio";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { botPresentationStart, presentedBotFrame, type BotMatch } from "./bot-match";
import {
  botFlightHints,
  botPresentationBoard,
  botPresentationCues,
  projectedTransferContacts,
  projectedPublicDraws,
  projectedInspectionRecycles,
  botUnownedActionCues,
} from "./bot-presentation";
import { AutomatedSpellFocus, type DraftSpellStage } from "./AutomatedSpellFocus";
import { AutomatedActionFeedback, captureActionFeedback } from "./AutomatedActionFeedback";
import type { ActionFeedback } from "@tcg/simulator-presentation/effects";
import { BotImpact, captureBotImpact } from "./BotImpact";
import { BotReviewRecorder } from "./bot-review";
import type { AutomatedFlightHints } from "./ManualCardFlights";
import { observeManualMotion, reportManualMotion } from "./manual-motion-diagnostics";

/** Human controls and bot scheduling share the same native-transition settlement gate. */
export function useAutomatedPresentation(
  match: BotMatch,
  viewer: PlayerId = "p1",
  showResult = true,
) {
  const caption = useBoardCaption(viewer);
  const arrivalFeedback = useArrivalFeedback();
  const reduced = useReducedMotion();
  const { settings } = useSimulatorSettings();
  const { playCue } = useSimulatorAudio();
  const [, refresh] = useState(0);
  const [review] = useState(() => new BotReviewRecorder(() => refresh((n) => n + 1)));
  const captureTransitionRef = useRef<((hints?: AutomatedFlightHints) => void) | null>(null);
  const ordered = useOrderedImpacts(captureTransitionRef, playCue);
  // Server and hydration start idle; the visibility effect enables client work.
  const [visible, setVisible] = useState(false);
  const [resultRevision, setResultRevision] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<ActionFeedback[]>([]);
  const transferAbort = useRef<AbortController | undefined>(undefined);
  const transferBatch = useRef<ActionCueBatch[]>([]);
  const transferHints = useRef<AutomatedFlightHints | undefined>(undefined);
  const ownedEventIds = useRef(new Set<string>());
  const [impact, setImpact] = useState<{
    strike: NonNullable<ReturnType<typeof captureBotImpact>>;
    before: ReturnType<typeof botPresentationBoard>;
  } | null>(null);
  const [preBoard, setPreBoard] = useState<ReturnType<typeof botPresentationBoard> | null>(null);
  const board = useMemo(() => botPresentationBoard(match, match.cursor, viewer), [match, viewer]);

  useLayoutEffect(() => {
    const motion = observeManualMotion((event) => review.motion(event));
    const audio = observeSimulatorAudioDebug((event) => review.audio(event));
    return () => {
      motion();
      audio();
      transferAbort.current?.abort();
      review.suspend();
      transferBatch.current.forEach((batch) => batch.cancel());
    };
  }, [review]);
  useEffect(() => {
    const change = () => {
      review.setVisible(!document.hidden);
      setVisible(!document.hidden);
    };
    change();
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, [review]);
  const issue = review.steps.find((step) => step.issue)?.issue;
  const begin = (
    next: BotMatch,
    decisionDurationMs?: number,
    decision?: ReviewDecision["decision"],
  ) => {
    if (impact || ordered.busy) throw new Error("Wait for the current impact to finish.");
    if (review.busy) {
      transferAbort.current?.abort();
      review.interruptForDecision();
    }
    if (issue) throw new Error(issue);
    const frame = presentedBotFrame(next);
    // Only measured hits belong to the overlay. Other damage keeps its event cue.
    const impactEvents = frame.events.filter(
      (event) =>
        (event.type === "damage" || event.type === "combatDamage") &&
        (event.amount ?? 0) > 0 &&
        event.card &&
        document.querySelector(`[data-riftbound-card="${CSS.escape(event.card)}"]`),
    );
    const strike = captureBotImpact({ events: impactEvents }, next.cursor);
    const nextBoard = botPresentationBoard(next, next.cursor, viewer);
    warmRiftboundReveals(frame.events, nextBoard);
    const actions = captureActionFeedback(frame.events, board, nextBoard, next.cursor);

    transferBatch.current.forEach((batch) => batch.cancel());
    transferAbort.current?.abort();
    const controller = new AbortController();
    transferAbort.current = controller;
    const start = botPresentationStart(next, next.cursor);
    const before = start === match.cursor ? board : botPresentationBoard(next, start, viewer);
    caption.present(frame.events, before, nextBoard, next.cursor);
    const hints = botFlightHints(next, viewer, before, nextBoard);
    const contacts = projectedTransferContacts(
      frame.events,
      before,
      nextBoard,
      next.cursor,
      hints,
      frame.actor,
    );
    const sequence = strike
      ? orderedImpactPlan(viewer, frame.events, board, nextBoard, next.cursor)
      : null;
    setFeedback(actions.filter((entry) => !sequence?.ownedIds.has(entry.id)));
    const pre =
      strike && !sequence
        ? preImpactTransfers(viewer, frame.events, board, nextBoard, next.cursor)
        : null;
    const arrivals = arrivalFeedback.begin(
      frame.events.filter((event) => !sequence?.ownedIds.has(`${next.cursor}:${event.sequence}`)),
      board,
      nextBoard,
      next.cursor,
      controller.signal,
    );
    ownedEventIds.current = new Set(
      [...actions, ...contacts]
        .map((entry) => entry.id)
        .concat(
          impactEvents.map((event) => `${next.cursor}:${event.sequence}`),
          [...arrivals.ownedIds],
          [...(sequence?.ownedIds ?? [])],
        ),
    );
    const batches = new Map<string, ActionCueBatch>();
    for (const renderer of ["cards", "runes:p1", "runes:p2", "board"]) {
      batches.set(
        renderer,
        new ActionCueBatch(
          contacts.filter(
            (entry) =>
              entry.renderer === renderer &&
              !pre?.ids.has(entry.id) &&
              !sequence?.ownedIds.has(entry.id),
          ),
          (cue) => playCue(cue, controller.signal),
        ),
      );
    }
    const callbacks = (renderer: string) => {
      const batch = batches.get(renderer)!;
      return {
        signal: controller.signal,
        onReady: (ids: readonly string[]) => {
          batch.ready(ids);
          arrivals.ready(renderer, ids);
        },
        onLand: (id: string) => {
          batch.landed(id);
          arrivals.landed(id, renderer);
        },
      };
    };
    transferBatch.current = [...batches.values()];
    transferHints.current = {
      ...(hints ?? { departures: [], arrivals: [] }),
      publicDraws: projectedPublicDraws(frame.events, before, nextBoard),
      inspectionRecycles: projectedInspectionRecycles(frame.events),
      ...callbacks("cards"),
      onDrawStart: (id) => batches.get("cards")!.landed(id, "card.draw"),
      onContact: (id) => batches.get("cards")!.landed(id, "card.play"),
      runes: { p1: callbacks("runes:p1"), p2: callbacks("runes:p2") },
      board: callbacks("board"),
    };
    const expected = botPresentationCues(next, next.cursor, viewer, nextBoard);
    const resultCue = expected.find((cue) => cue === "game.win" || cue === "game.loss");
    review.begin(
      next.cursor,
      expected,
      decision,
      resultCue
        ? {
            cues: [resultCue],
            start: () => {
              setResultRevision(next.cursor);
              playCue(resultCue);
            },
          }
        : undefined,
      next.presentationFrom,
      decisionDurationMs,
    );
    setPreBoard(null);
    setResultRevision(null);
    if (sequence) {
      ordered.run(sequence, next.cursor, controller.signal, () => {
        if (captureTransitionRef.current) captureTransitionRef.current(transferHints.current);
        else {
          transferHints.current?.onReady?.([]);
          transferHints.current?.runes?.p1?.onReady([]);
          transferHints.current?.runes?.p2?.onReady([]);
          transferHints.current?.board?.onReady([]);
        }
      });
    } else if (strike && pre) {
      setPreBoard(pre.board);
      capturePreImpactTransfers(
        pre,
        captureTransitionRef.current,
        playCue,
        controller.signal,
        () => {
          setPreBoard(null);
          setImpact({
            strike: captureBotImpact({ events: impactEvents }, next.cursor) ?? strike,
            before: pre.board,
          });
        },
      );
    } else {
      if (captureTransitionRef.current) captureTransitionRef.current(transferHints.current);
      else
        batches.forEach((batch, renderer) => {
          batch.ready([]);
          arrivals.flushUnmeasured(renderer);
        });
      if (strike) setImpact({ strike, before: board });
    }
  };
  const resultVisible = !!match.session.state.winner && resultRevision === match.cursor;
  const renderOverlay = (draftStage?: DraftSpellStage) => (
    <>
      {arrivalFeedback.overlay}
      <AutomatedSpellFocus
        draftStage={draftStage}
        state={match.frames[match.cursor]!.state}
        board={board}
        viewer={viewer}
        effectsPending={
          review.busy || ordered.busy || !!impact || !!preBoard || feedback.length > 0
        }
      />
      {impact && (
        <BotImpact
          strike={impact.strike}
          onError={(message) => review.fail(message)}
          onDone={() => {
            if (captureTransitionRef.current) captureTransitionRef.current(transferHints.current);
            else {
              transferHints.current?.onReady?.([]);
              transferHints.current?.runes?.p1?.onReady([]);
              transferHints.current?.runes?.p2?.onReady([]);
              transferHints.current?.board?.onReady([]);
            }
            setImpact(null);
          }}
        />
      )}
      {!ordered.busy && !preBoard && !impact && feedback.length > 0 && (
        <AutomatedActionFeedback
          entries={feedback}
          signal={transferAbort.current?.signal}
          revision={match.cursor}
          onDone={() => setFeedback([])}
          onError={(message) => review.fail(message)}
        />
      )}
      {showResult && resultVisible && (
        <motion.div
          className="riftbound-bot-result"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reduced ? 0 : cardMotionMs("reposition", settings.animationSpeed) / 1000,
          }}
          onAnimationStart={() => reportManualMotion("result", "game-result", "started")}
          onAnimationComplete={() => reportManualMotion("result", "game-result", "settled")}
        >
          <strong>{match.session.state.winner === "p1" ? "You" : "Bot"} won</strong>
          <span>
            {match.session.state.players.p1.points} – {match.session.state.players.p2.points}
          </span>
        </motion.div>
      )}
      {caption.overlay}
      {ordered.overlay}
    </>
  );
  return {
    review,
    busy: review.busy,
    inputBlocked: ordered.busy || !!impact || !!issue,
    visible,
    issue,
    begin,
    resultVisible,
    reset: (keepHistory = false) => {
      transferAbort.current?.abort();
      ordered.clear();
      if (keepHistory) review.suspend();
      else review.reset();
      setImpact(null);
      setPreBoard(null);
      setFeedback([]);
      caption.clear();
      arrivalFeedback.clear();
      ownedEventIds.current.clear();
      transferBatch.current.forEach((batch) => batch.cancel());
      transferHints.current = undefined;
      setResultRevision(null);
    },
    board: ordered.board ?? preBoard ?? impact?.before ?? board,
    captureTransitionRef,
    cues: botUnownedActionCues(match, viewer, ownedEventIds.current, board).filter(
      (cue) => cue !== "game.win" && cue !== "game.loss",
    ),
    overlay: renderOverlay(),
    renderOverlay,
  };
}
