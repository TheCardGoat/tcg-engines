import { AutomatedActionFeedback, captureActionFeedback } from "./AutomatedActionFeedback";
import { riftboundActionPresentations } from "./action-presentation";
import type { ActionFeedback } from "@tcg/simulator-presentation/effects";
import { useRef, useState, type MutableRefObject } from "react";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { BotImpact, captureBotImpact } from "./BotImpact";
import { capturePreImpactTransfers } from "./pre-impact-transfers";
import type { orderedImpactPlan, OrderedImpactStage } from "./ordered-impact-plan";
import type { AutomatedFlightHints } from "./ManualCardFlights";

/** Shared by native practice and accepted hosted snapshots. */
export function useOrderedImpacts(
  capture: MutableRefObject<((hints?: AutomatedFlightHints) => void) | null>,
  play: (cue: SimulatorAudioCueId) => void,
) {
  const [current, setCurrent] = useState<{
    stage: OrderedImpactStage;
    feedback?: ActionFeedback[];
    revision: number;
    strike: ReturnType<typeof captureBotImpact>;
    signal: AbortSignal;
    next: () => void;
  } | null>(null);
  const generation = useRef(0);
  const clear = () => {
    generation.current++;
    setCurrent(null);
  };
  const run = (
    plan: NonNullable<ReturnType<typeof orderedImpactPlan>>,
    revision: number,
    signal: AbortSignal,
    done: () => void,
  ) => {
    const token = ++generation.current;
    let index = 0;
    const next = () => {
      if (signal.aborted || generation.current !== token) return;
      const stage = plan.stages[index++];
      if (!stage) {
        setCurrent(null);
        done();
        return;
      }
      let settled = false;
      const advance = () => {
        if (settled) return;
        settled = true;
        next();
      };
      if (stage.kind === "transfer") {
        setCurrent({ stage, revision, strike: null, signal, next: advance });
        capturePreImpactTransfers(stage.plan, capture.current, play, signal, advance);
      } else if (stage.kind === "feedback") {
        // Pulse the public source before its controller row or attachment anchor changes.
        const relation = stage.events.every((event) =>
          ["controlChanged", "attached", "detached"].includes(event.type),
        );
        const displayed = relation ? { ...stage, board: stage.before } : stage;
        let relationSettling = false;
        const settleRelation = () => {
          if (!relation) return advance();
          if (relationSettling) return;
          relationSettling = true;
          if (signal.aborted || generation.current !== token) return;
          // Attachment/control changes can reposition both the source and its
          // neighbours. The board reports which of these public cards really move.
          const contacts = Object.values(stage.board.cards)
            .filter(
              (card) =>
                card.face === "up" &&
                ["base", "play", "battlefieldTwo", "battlefieldThree"].includes(card.zone),
            )
            .map((card) => ({
              id: `relation:${revision}:${stage.events[0]!.sequence}:${card.id}`,
              target: card.id,
              renderer: "board",
              cue: "relation.change" as const,
            }));
          const transfer = { board: stage.board, ids: new Set<string>(), contacts, sources: {} };
          setCurrent({
            stage: { kind: "transfer", plan: transfer },
            revision,
            strike: null,
            signal,
            next: advance,
          });
          // The relation pulse already owns its sound; pose settlement is silent.
          capturePreImpactTransfers(transfer, capture.current, () => {}, signal, advance);
        };
        const feedback = captureActionFeedback(
          stage.events,
          stage.before,
          displayed.board,
          revision,
        );
        if (!feedback.length) {
          for (const entry of riftboundActionPresentations(stage.events)) play(entry.cue);
          settleRelation();
          return;
        }
        setCurrent({
          stage: displayed,
          revision,
          strike: null,
          feedback,
          signal,
          next: settleRelation,
        });
      } else {
        const visible = stage.events.filter(
          (event) =>
            event.card &&
            document.querySelector(`[data-riftbound-card="${CSS.escape(event.card)}"]`),
        );
        const strike = captureBotImpact({ events: visible }, revision);
        if (!strike) {
          advance();
          return;
        }
        setCurrent({ stage, revision, strike, signal, next: advance });
      }
    };
    next();
  };
  return {
    run,
    clear,
    busy: !!current,
    board: current?.stage.kind === "transfer" ? current.stage.plan.board : current?.stage.board,
    overlay:
      current?.strike && current.stage.kind === "impact" ? (
        <BotImpact
          key={current.stage.events[0]?.sequence}
          strike={current.strike}
          signal={current.signal}
          onDone={current.next}
          onError={current.next}
        />
      ) : current?.feedback?.length ? (
        <AutomatedActionFeedback
          key={current.feedback[0]!.id}
          entries={current.feedback}
          revision={current.revision}
          signal={current.signal}
          diagnosticId={`ordered:${current.feedback[0]!.id}`}
          onDone={current.next}
          onError={current.next}
        />
      ) : null,
  };
}
