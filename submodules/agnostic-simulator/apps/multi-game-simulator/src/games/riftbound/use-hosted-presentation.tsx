import { useBoardCaption } from "./use-board-caption";
import { warmRiftboundReveals } from "./riftbound-artwork-cache";
import { BotReviewRecorder } from "./bot-review";
import { observeManualMotion } from "./manual-motion-diagnostics";
import { orderedImpactPlan } from "./ordered-impact-plan";
import { useOrderedImpacts } from "./use-ordered-impacts";
import { preImpactTransfers, capturePreImpactTransfers } from "./pre-impact-transfers";
import { useArrivalFeedback } from "./use-arrival-feedback";
import { hostedReplacementHints } from "./hosted-replacement-hints";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { publicStateCues, enteringSpell } from "./public-state-cues";
import { BotImpact, captureBotImpact } from "./BotImpact";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RiftboundAutomatedViewer } from "@tcg/riftbound-server-adapter/automated-view-contract";
import { ActionCueBatch } from "@tcg/simulator-presentation/audio/action-cue-batch";
import type { ActionFeedback } from "@tcg/simulator-presentation/effects";
import { useSimulatorAudio } from "../../simulator/audio";
import { hostedPresentationEvents } from "./hosted-presentation-events";
import { projectRiftboundHosted } from "./hosted-projection";
import {
  projectedInspectionRecycles,
  projectedPublicDraws,
  projectedTransferContacts,
} from "./bot-presentation";
import { captureActionFeedback, AutomatedActionFeedback } from "./AutomatedActionFeedback";
import { riftboundActionPresentations } from "./action-presentation";
import type { AutomatedFlightHints } from "./ManualCardFlights";

/** Consume only accepted viewer snapshots; presentation never submits a game action. */
export function useHostedPresentation(viewer: "p1" | "p2") {
  const { playCue } = useSimulatorAudio();
  const [, refresh] = useState(0);
  const [settlement] = useState(() => new BotReviewRecorder(() => refresh((n) => n + 1)));
  useLayoutEffect(() => {
    const stop = observeManualMotion((event) => settlement.motion(event));
    return () => {
      stop();
      settlement.suspend();
    };
  }, [settlement]);
  const caption = useBoardCaption(viewer);
  const arrivalFeedback = useArrivalFeedback();
  const captureTransitionRef = useRef<((hints?: AutomatedFlightHints) => void) | null>(null);
  const ordered = useOrderedImpacts(captureTransitionRef, playCue);
  const active = useRef<{ controller: AbortController; batches: ActionCueBatch[] } | null>(null);
  const [feedback, setFeedback] = useState<{ entries: ActionFeedback[]; revision: number } | null>(
    null,
  );
  const [impact, setImpact] = useState<{
    strike: NonNullable<ReturnType<typeof captureBotImpact>>;
    before: ReturnType<typeof projectRiftboundHosted>;
    release: () => void;
  } | null>(null);
  const [preBoard, setPreBoard] = useState<ReturnType<typeof projectRiftboundHosted> | null>(null);
  const [animate, setAnimate] = useState(false);
  const cancel = () => {
    active.current?.controller.abort();
    active.current?.batches.forEach((batch) => batch.cancel());
    active.current = null;
  };
  useEffect(() => cancel, []);
  const reset = () => {
    cancel();
    settlement.reset();
    ordered.clear();
    setFeedback(null);
    caption.clear();
    arrivalFeedback.clear();
    setImpact(null);
    setPreBoard(null);
    setAnimate(false);
  };
  const accept = (
    before: RiftboundAutomatedViewer | null,
    after: RiftboundAutomatedViewer,
    kind: "game_joined" | "state_sync" | "state_update",
  ) => {
    const events = hostedPresentationEvents(before, after, kind);
    // Duplicate delivery must not cancel the still-playing accepted transition.
    if (
      kind === "state_update" &&
      before &&
      after.stateVersion === before.stateVersion &&
      before.actorIdsByPlayer.p1 === after.actorIdsByPlayer.p1 &&
      before.actorIdsByPlayer.p2 === after.actorIdsByPlayer.p2 &&
      before.presentation?.lastEventSequence === after.presentation?.lastEventSequence
    )
      return;
    reset();
    if (
      !before ||
      kind !== "state_update" ||
      document.hidden ||
      after.stateVersion <= before.stateVersion ||
      before.actorIdsByPlayer.p1 !== after.actorIdsByPlayer.p1 ||
      before.actorIdsByPlayer.p2 !== after.actorIdsByPlayer.p2 ||
      (before.presentation &&
        after.presentation &&
        after.presentation.lastEventSequence < before.presentation.lastEventSequence)
    )
      return;
    const oldBoard = projectRiftboundHosted(before, viewer);
    const nextBoard = projectRiftboundHosted(after, viewer);
    warmRiftboundReveals(events, nextBoard);
    const revision = after.stateVersion;
    caption.present(events, oldBoard, nextBoard, revision);
    settlement.begin(revision);
    const entries = captureActionFeedback(events, oldBoard, nextBoard, revision);
    const replacement = hostedReplacementHints(events, oldBoard, nextBoard, viewer);
    const contacts = projectedTransferContacts(
      events,
      oldBoard,
      nextBoard,
      revision,
      replacement?.hints,
      replacement?.owner,
    );
    // Only public, measurable targets enter the visual impact. Other outcomes keep their cue.
    const impactEvents = events.filter(
      (event) =>
        event.card &&
        oldBoard.cards[event.card]?.face === "up" &&
        document.querySelector(`[data-riftbound-card="${CSS.escape(event.card)}"]`),
    );
    const strike = captureBotImpact({ events: impactEvents }, revision);
    const impactIds = new Set(
      strike
        ? impactEvents
            .filter(
              (event) => ["damage", "combatDamage"].includes(event.type) && (event.amount ?? 0) > 0,
            )
            .map((event) => event.sequence)
        : [],
    );
    const sequence = strike
      ? orderedImpactPlan(viewer, events, oldBoard, nextBoard, revision)
      : null;
    const pre =
      strike && !sequence
        ? preImpactTransfers(viewer, events, oldBoard, nextBoard, revision)
        : null;
    const controller = new AbortController();
    const arrivals = arrivalFeedback.begin(
      events.filter((event) => !sequence?.ownedIds.has(`${revision}:${event.sequence}`)),
      oldBoard,
      nextBoard,
      revision,
      controller.signal,
    );
    const batches = new Map(
      ["cards", "runes:p1", "runes:p2", "board"].map((renderer) => [
        renderer,
        new ActionCueBatch(
          contacts.filter(
            (contact) =>
              contact.renderer === renderer &&
              !pre?.ids.has(contact.id) &&
              !sequence?.ownedIds.has(contact.id),
          ),
          (cue) => playCue(cue, controller.signal),
        ),
      ]),
    );
    active.current = { controller, batches: [...batches.values()] };
    const callbacks = (renderer: string) => ({
      signal: controller.signal,
      onReady: (ids: readonly string[]) => {
        batches.get(renderer)!.ready(ids);
        arrivals.ready(renderer, ids);
      },
      onLand: (id: string) => {
        batches.get(renderer)!.landed(id);
        arrivals.landed(id, renderer);
      },
    });
    const hints: AutomatedFlightHints = {
      publicDraws: projectedPublicDraws(events, oldBoard, nextBoard),
      inspectionRecycles: projectedInspectionRecycles(events),
      replaceHand: replacement?.hints.replaceHand,
      departures: [
        ...(replacement?.hints.departures ?? []),
        ...events.flatMap((event) => {
          const card = event.card ? oldBoard.cards[event.card] : undefined;
          return event.type === "killed" && card?.token && !nextBoard.cards[card.id]
            ? [{ id: card.id, owner: card.ownerId, zone: "removed" }]
            : [];
        }),
      ],
      arrivals: replacement?.hints.arrivals ?? [],
      ...callbacks("cards"),
      onDrawStart: (id) => batches.get("cards")!.landed(id, "card.draw"),
      onContact: (id) => batches.get("cards")!.landed(id, "card.play"),
      runes: { p1: callbacks("runes:p1"), p2: callbacks("runes:p2") },
      board: callbacks("board"),
    };
    let released = false;
    const release = () => {
      if (controller.signal.aborted || released) return;
      released = true;
      if (captureTransitionRef.current) captureTransitionRef.current(hints);
      else
        batches.forEach((batch, renderer) => {
          batch.ready([]);
          arrivals.flushUnmeasured(renderer);
        });
    };
    if (sequence) {
      ordered.run(sequence, revision, controller.signal, release);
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
            strike: captureBotImpact({ events: impactEvents }, revision) ?? strike,
            before: pre.board,
            release,
          });
        },
      );
    } else if (strike) setImpact({ strike, before: oldBoard, release });
    else release();
    const owned = new Set(
      [...entries, ...contacts]
        .map((entry) => entry.id)
        .concat([...arrivals.ownedIds], [...(sequence?.ownedIds ?? [])]),
    );
    const actions = riftboundActionPresentations(events);
    for (const entry of actions)
      if (
        !impactIds.has(entry.eventId) &&
        !owned.has(`${revision}:${entry.eventId}`) &&
        (entry.action !== "reveal" || (entry.card && nextBoard.cards[entry.card]?.face === "up"))
      )
        playCue(entry.cue);
    const semanticCues = new Set<SimulatorAudioCueId>(actions.map((entry) => entry.cue));
    if (!semanticCues.has("card.play") && enteringSpell(oldBoard, nextBoard)) playCue("card.play");
    for (const cue of publicStateCues(before.game, after.game, viewer))
      if (!semanticCues.has(cue)) playCue(cue);
    setFeedback({
      entries: entries.filter((entry) => !sequence?.ownedIds.has(entry.id)),
      revision,
    });
    setAnimate(true);
  };
  return {
    accept,
    reset,
    captureTransitionRef,
    animate,
    effectsPending:
      settlement.busy || ordered.busy || !!preBoard || !!impact || !!feedback?.entries.length,
    heldBoard: ordered.board ?? preBoard ?? impact?.before,
    overlay: (
      <>
        {ordered.overlay}
        {caption.overlay}
        {arrivalFeedback.overlay}
        {impact && (
          <BotImpact
            strike={impact.strike}
            signal={active.current?.controller.signal}
            onError={() => {
              impact.release();
              setImpact(null);
            }}
            onDone={() => {
              impact.release();
              setImpact(null);
            }}
          />
        )}
        {!ordered.busy && !preBoard && !impact && feedback?.entries.length ? (
          <AutomatedActionFeedback
            entries={feedback.entries}
            revision={feedback.revision}
            signal={active.current?.controller.signal}
            onDone={() =>
              setFeedback((current) => (current?.revision === feedback.revision ? null : current))
            }
            onError={() =>
              setFeedback((current) => (current?.revision === feedback.revision ? null : current))
            }
          />
        ) : null}
      </>
    ),
  };
}
