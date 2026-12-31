import { createSemanticCycleDetector, stableBotHash } from "@tcg/bot-core";
import type { FilteredMatchView } from "../view/filter.ts";

/** Public-board fingerprint used to detect a chooser walking the same view. */
export function semanticViewHash(view: unknown): string {
  return stableBotHash(
    JSON.parse(
      JSON.stringify(view, (key, value) =>
        key === "stateID" || key === "_stateID" ? undefined : value,
      ),
    ),
  );
}

interface Observation {
  view: FilteredMatchView;
  group: string;
  hash?: string;
}

/** Repeated attack and trigger windows are normal. Require eight matching boards in 64 steps. */
export function createAutoMatchCycleDetector() {
  const repeatThreshold = 8;
  const windowSize = 64;
  const groups = createSemanticCycleDetector({ repeatThreshold, windowSize });
  const recent: Observation[] = [];

  return (view: FilteredMatchView): boolean => {
    // Equal public views always agree on these fields. Only hash the full
    // snapshots once enough of them could describe the same board.
    const group = JSON.stringify([
      view.turnNumber,
      view.gamePhase,
      view.activePlayerId,
      view.prompt.status,
      view.attackState !== null,
    ]);
    const current: Observation = { view, group };
    recent.push(current);
    if (recent.length > windowSize) recent.shift();
    if (!groups.observe(group).repeated) return false;

    current.hash = semanticViewHash(view);
    let matches = 0;
    for (const entry of recent) {
      if (entry.group !== group) continue;
      entry.hash ??= semanticViewHash(entry.view);
      if (entry.hash === current.hash) matches++;
      if (matches >= repeatThreshold) return true;
    }
    return false;
  };
}
