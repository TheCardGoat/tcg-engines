import { useCallback, useLayoutEffect, useRef } from "react";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { usePresentationSettings } from "../presentation-settings";
import { playSimulatorSound } from "./sound-service";

/** Recheck live preferences and lifetime when deferred audio actually starts. */
export function usePresentationAudio() {
  const settings = usePresentationSettings();
  const latest = useRef(settings);
  latest.current = settings;
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return useCallback((cue: SimulatorAudioCueId, current: () => boolean = () => true) => {
    const permitted = () =>
      mounted.current && latest.current.soundEnabled && !document.hidden && current();
    if (permitted()) playSimulatorSound(cue, permitted);
  }, []);
}
