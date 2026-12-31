import { createAudioCueScheduler } from "@tcg/simulator-runtime/audio";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { playSimulatorSound } from "@tcg/simulator-presentation/audio/sound-service";

export type CyberpunkEffectSoundId = "defeat" | "lockOn" | "wipeCharge" | "wipeImpact" | "goSolo";

export interface CyberpunkEffectAudioController {
  play(sound: CyberpunkEffectSoundId, delayMs?: number): void;
  cancelScheduled(): void;
  dispose(): void;
}

// Use the player's sound pack and volume for signature effects too.
const EFFECT_CUES: Record<CyberpunkEffectSoundId, SimulatorAudioCueId> = {
  defeat: "card.destroy",
  lockOn: "combat.block",
  wipeCharge: "effect.trigger",
  wipeImpact: "combat.hit",
  goSolo: "card.play",
};

export function createCyberpunkEffectAudio(
  getGain: () => number,
): CyberpunkEffectAudioController | null {
  if (typeof window === "undefined" || typeof navigator === "undefined") return null;
  if (navigator.userAgent.includes("jsdom")) return null;
  const scheduler = createAudioCueScheduler(playSimulatorSound, () => getGain() > 0);
  return {
    play(sound, delayMs) {
      scheduler.play(EFFECT_CUES[sound], delayMs);
    },
    cancelScheduled: () => scheduler.cancelScheduled(),
    dispose: () => scheduler.dispose(),
  };
}
