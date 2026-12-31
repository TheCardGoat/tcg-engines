import { sameFeedbackAnchor, transferRenderer } from "./transfer-contacts";
import { useState } from "react";
import type { GameEvent } from "@tcg/riftbound-engine";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { hasLocalActionFeedback, type ActionFeedback } from "@tcg/simulator-presentation/effects";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { riftboundActionPresentations } from "./action-presentation";
import { AutomatedActionFeedback, captureActionFeedback } from "./AutomatedActionFeedback";
import { useSimulatorAudio } from "../../simulator/audio";

/** Own moving-card feedback until its destination anchor is available. */
export class ArrivalFeedback {
  readonly ownedIds: ReadonlySet<string>;
  private pending = new Map<string, { renderer: string; events: GameEvent[] }>();
  constructor(
    events: readonly GameEvent[],
    before: RiftboundClientMatchStateV1,
    private after: RiftboundClientMatchStateV1,
    private revision: number,
    private signal: AbortSignal,
    private show: (target: string, entries: ActionFeedback[]) => void,
    private playCue: (cue: SimulatorAudioCueId) => void,
  ) {
    const owned = new Set<string>();
    for (const entry of riftboundActionPresentations(events)) {
      if (!entry.card || entry.action === "counter" || !hasLocalActionFeedback(entry.action))
        continue;
      const old = before.cards[entry.card],
        next = after.cards[entry.card];
      if (
        !next ||
        next.face !== "up" ||
        (old && sameFeedbackAnchor(old, next) && old.face === "up")
      )
        continue;
      owned.add(`${revision}:${entry.eventId}`);
      this.pending.set(entry.card, {
        renderer: transferRenderer(old, next),
        events: events.filter((event) => event.card === entry.card),
      });
    }
    this.ownedIds = owned;
  }
  ready(renderer: string, moving: readonly string[]) {
    if (this.signal.aborted) return;
    for (const [target, entry] of this.pending)
      if (entry.renderer === renderer && !moving.includes(target)) this.landed(target);
  }
  flushUnmeasured(renderer: string) {
    for (const [target, entry] of this.pending)
      if (entry.renderer === renderer) this.finish(target, false);
  }
  landed(target: string, renderer?: string) {
    if (renderer && this.pending.get(target)?.renderer !== renderer) return;
    this.finish(target, true);
  }
  private finish(target: string, measure: boolean) {
    if (this.signal.aborted) return;
    const pending = this.pending.get(target);
    if (!pending) return;
    this.pending.delete(target);
    const entries = measure
      ? captureActionFeedback(pending.events, this.after, this.after, this.revision).filter(
          (entry) => this.ownedIds.has(entry.id),
        )
      : [];
    const measured = new Set(entries.map((entry) => entry.id));
    // Missing/offscreen anchors retain action audio without painting at a stale position.
    for (const entry of riftboundActionPresentations(pending.events))
      if (
        this.ownedIds.has(`${this.revision}:${entry.eventId}`) &&
        !measured.has(`${this.revision}:${entry.eventId}`)
      )
        this.playCue(entry.cue);
    if (entries.length) this.show(target, entries);
  }
}

export function useArrivalFeedback() {
  const { playCue } = useSimulatorAudio();
  const [groups, setGroups] = useState<
    { key: string; revision: number; entries: ActionFeedback[]; signal: AbortSignal }[]
  >([]);
  return {
    clear: () => setGroups([]),
    begin: (
      events: readonly GameEvent[],
      before: RiftboundClientMatchStateV1,
      after: RiftboundClientMatchStateV1,
      revision: number,
      signal: AbortSignal,
    ) => {
      setGroups([]);
      return new ArrivalFeedback(
        events,
        before,
        after,
        revision,
        signal,
        (target, entries) => {
          setGroups((previous) => [
            ...previous,
            { key: `${revision}:${target}`, revision, entries, signal },
          ]);
        },
        playCue,
      );
    },
    overlay: groups.map((group) => (
      <AutomatedActionFeedback
        key={group.key}
        entries={group.entries}
        revision={group.revision}
        signal={group.signal}
        diagnosticId={`arrival:${group.key}`}
        onDone={() => setGroups((previous) => previous.filter((entry) => entry !== group))}
        onError={() => setGroups((previous) => previous.filter((entry) => entry !== group))}
      />
    )),
  };
}
