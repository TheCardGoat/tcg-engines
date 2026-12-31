import { createContext, useCallback, useContext, useEffect, useMemo } from "react";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import type { CompiledAudioCue } from "@tcg/simulator-runtime/animation";
import { useSimulatorSettings } from "../settings/SimulatorSettingsProvider";
import {
  disposeSimulatorSoundService,
  initSimulatorSoundService,
  playSimulatorSound,
  setSimulatorSoundPack,
  setSimulatorSoundVolume,
} from "@tcg/simulator-presentation/audio/sound-service";
import { useSimulatorCueScheduler } from "./useSimulatorCueScheduler";
import { simulatorAudioDebug } from "@tcg/simulator-presentation/audio/debug";

export interface SimulatorAudioContextValue {
  readonly playCue: (cue: SimulatorAudioCueId, signal?: AbortSignal) => void;
  readonly scheduleAnimationSteps: (steps: readonly CompiledAudioCue[]) => void;
  readonly cancelScheduledCues: () => void;
}

const FALLBACK_SIMULATOR_AUDIO_CONTEXT: SimulatorAudioContextValue = {
  playCue: () => undefined,
  scheduleAnimationSteps: () => undefined,
  cancelScheduledCues: () => undefined,
};

const SimulatorAudioContext = createContext<SimulatorAudioContextValue>(
  FALLBACK_SIMULATOR_AUDIO_CONTEXT,
);

export function SimulatorAudioProvider({ children }: { readonly children: React.ReactNode }) {
  const { settings } = useSimulatorSettings();
  const playCue = useCallback((cue: SimulatorAudioCueId, signal?: AbortSignal) => {
    playSimulatorSound(cue, signal ? () => !signal.aborted : undefined);
  }, []);
  const { scheduleAnimationSteps, cancelScheduledCues } = useSimulatorCueScheduler(
    playSimulatorSound,
    settings.soundVolume > 0,
  );

  useEffect(() => {
    void initSimulatorSoundService().catch((error: unknown) => {
      simulatorAudioDebug("initialization-failed", { error: String(error) });
    });
    return () => {
      disposeSimulatorSoundService();
    };
  }, []);

  useEffect(() => {
    setSimulatorSoundVolume(settings.soundVolume);
    if (settings.soundVolume === 0) {
      cancelScheduledCues();
    }
  }, [cancelScheduledCues, settings.soundVolume]);

  useEffect(() => {
    let cancelled = false;
    setSimulatorSoundPack(settings.soundPack).catch((error: unknown) => {
      if (cancelled) return;
      simulatorAudioDebug("sound-pack-load-failed", {
        pack: settings.soundPack,
        error: String(error),
      });
      // A pack that cannot be fetched must not leave the board silent.
      if (settings.soundPack !== "original") {
        void setSimulatorSoundPack("original").catch(() => undefined);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [settings.soundPack]);

  const value = useMemo<SimulatorAudioContextValue>(
    () => ({ playCue, scheduleAnimationSteps, cancelScheduledCues }),
    [cancelScheduledCues, playCue, scheduleAnimationSteps],
  );

  return <SimulatorAudioContext.Provider value={value}>{children}</SimulatorAudioContext.Provider>;
}

export function SimulatorAudioBridgeProvider({
  value,
  children,
}: {
  readonly value: SimulatorAudioContextValue;
  readonly children: React.ReactNode;
}) {
  return <SimulatorAudioContext.Provider value={value}>{children}</SimulatorAudioContext.Provider>;
}

export function useSimulatorAudio(): SimulatorAudioContextValue {
  return useContext(SimulatorAudioContext);
}
