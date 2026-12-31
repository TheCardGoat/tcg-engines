import { useEffect, useRef } from "react";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { useSimulatorAudio } from "./SimulatorAudioProvider";

/** For boards with a public action log and no compiled animation audio track.
 * A snapshot, handoff, undo or refresh establishes a new silent baseline.
 */
export function useCommittedLogAudio<Entry>({
  entries,
  scope,
  version,
  silent = false,
  cues,
}: {
  entries: readonly Entry[] | undefined;
  scope: string;
  version: number;
  silent?: boolean;
  cues: (appended: readonly Entry[]) => readonly SimulatorAudioCueId[];
}) {
  const { playCue } = useSimulatorAudio();
  const heard = useRef<{ scope: string; version: number; count: number } | null>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    const before = heard.current;
    heard.current = entries ? { scope, version, count: entries.length } : null;
    if (
      !before ||
      !entries ||
      before.scope !== scope ||
      version < before.version ||
      entries.length < before.count ||
      silent ||
      document.hidden
    ) {
      pending.current?.abort();
      return;
    }
    if (version === before.version || entries.length === before.count) return;
    pending.current?.abort();
    pending.current = new AbortController();
    for (const cue of cues(entries.slice(before.count))) playCue(cue, pending.current.signal);
  }, [scope, version, entries, silent, cues, playCue]);
}
