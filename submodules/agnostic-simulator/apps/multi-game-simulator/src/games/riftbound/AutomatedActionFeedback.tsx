import { m } from "../../i18n/messages";
import { effectSourceRect } from "./effect-source";
import { CardMarkerIcon } from "./CardMarkers";
import { cardMight } from "./card-might";
import { sameFeedbackAnchor } from "./transfer-contacts";
import { createPortal } from "react-dom";
import { useReducedMotion } from "@mantine/hooks";
import {
  ActionFeedbackOverlay,
  hasLocalActionFeedback,
  type ActionFeedback,
} from "@tcg/simulator-presentation/effects";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import type { GameEvent } from "@tcg/riftbound-engine";
import { riftboundActionPresentations } from "./action-presentation";
import { useSimulatorAudio } from "../../simulator/audio";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { reportManualMotion } from "./manual-motion-diagnostics";

/** Only stable public anchors can be measured before the accepted transition. */
export function captureActionFeedback(
  events: readonly GameEvent[],
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
  revision: number,
): ActionFeedback[] {
  const observed = new Map<string, number>();
  return riftboundActionPresentations(events).flatMap((entry) => {
    if (!hasLocalActionFeedback(entry.action)) return [];
    if (entry.action === "shuffle") {
      if (!entry.player || !entry.deck) return [];
      const pile = document.querySelector(
        `[data-riftbound-pile="${CSS.escape(`${entry.player}:${entry.deck}`)}"]`,
      );
      return measuredFeedback(pile, `${revision}:${entry.eventId}`, entry.action);
    }
    if (!entry.card) return [];
    const old = before.cards[entry.card],
      next = after.cards[entry.card];
    // Counters close at the public source before it leaves, never at its discard destination.
    const counter = entry.action === "counter";
    if (!old || old.face !== "up") return [];
    if (!counter && (!next || next.face !== "up" || !sameFeedbackAnchor(old, next))) return [];
    const id = CSS.escape(entry.card);
    const element =
      (counter && document.querySelector(`[data-sim-entity-id="${id}"] [data-sim-anchor-id]`)) ||
      document.querySelector(`[data-riftbound-card="${id}"]`);
    const feedback = measuredFeedback(element, `${revision}:${entry.eventId}`, entry.action);
    const beat = feedback[0];
    if (!beat || !element) return feedback;
    if (
      ["stat", "status"].includes(entry.recipe) &&
      entry.source &&
      before.cards[entry.source]?.face === "up"
    ) {
      const source = effectSourceRect(entry.source);
      if (source) beat.origin = { x: source.left + source.width / 2, y: source.top };
    }
    if (entry.action === "buff" || entry.action === "debuff") {
      const badge = (
        element.querySelector(".riftbound-might-badge > span") ??
        document.querySelector(`[data-might-number="${id}"]`)
      )?.getBoundingClientRect();
      const from =
        observed.get(old.id) ?? cardMight(old, before.cardDefinitions[old.cardId], before);
      const to =
        entry.mightDelta !== undefined && from !== undefined
          ? Math.max(0, from + entry.mightDelta)
          : next && cardMight(next, after.cardDefinitions[next.cardId], after);
      if (to !== undefined) observed.set(old.id, to);
      if (before !== after && badge && from !== undefined && to !== undefined && from !== to) {
        beat.value = { from, to, x: badge.left + badge.width / 2, y: badge.top + badge.height / 2 };
      }
      if (entry.amount) beat.label = (entry.action === "buff" ? "+" : "−") + Math.abs(entry.amount);
    }
    return feedback;
  });
}

function measuredFeedback(
  element: Element | null,
  id: string,
  action: ActionFeedback["action"],
): ActionFeedback[] {
  if (!element) return [];
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height) return [];
  return [
    {
      id,
      action,
      rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
    },
  ];
}

export function AutomatedActionFeedback({
  entries,
  revision,
  onDone,
  onError,
  signal,
  diagnosticId,
}: {
  entries: readonly ActionFeedback[];
  revision: number;
  onDone: () => void;
  onError: (message: string) => void;
  signal?: AbortSignal;
  diagnosticId?: string;
}) {
  const { playCue } = useSimulatorAudio();
  const { settings } = useSimulatorSettings();
  const reduced = useReducedMotion();
  const id = diagnosticId ?? `actions:${revision}`;
  return createPortal(
    <ActionFeedbackOverlay
      entries={entries}
      markerIcon={(entry) =>
        entry.label && (entry.action === "buff" || entry.action === "debuff") ? (
          <CardMarkerIcon icon="might" />
        ) : null
      }
      signal={signal}
      speed={settings.animationSpeed}
      reduced={reduced}
      onCue={(cue) => playCue(cue)}
      onStart={() => reportManualMotion(id, "action-feedback", "started")}
      onError={(error) => onError(m.action_animation_failed_value1({ value1: String(error) }))}
      onDone={() => {
        reportManualMotion(id, "action-feedback", "settled");
        onDone();
      }}
    />,
    document.body,
  );
}
