import type { SimulatorAudioCueId } from "@tcg/protocol";

export const SIMULATOR_SOUND_PACKS = [
  {
    id: "original",
    label: "Original",
    description: "The current compact synthesized cues.",
    delivery: "generated",
  },
  {
    id: "kenney-casino",
    label: "Kenney Casino",
    description: "Recorded cards, chips and dice with synthesized action cues.",
    delivery: "cdn",
  },
  {
    id: "kenney-sci-fi",
    label: "Kenney Sci-Fi",
    description: "Casino card handling with metal impacts, energy shields and electronic effects.",
    delivery: "cdn",
  },
  {
    id: "tabletop",
    label: "Tabletop",
    description: "Paper, wood, dice, and restrained metal impacts.",
    delivery: "cdn",
  },
  {
    id: "arcane",
    label: "Arcane",
    description: "Soft resonant sweeps, bells, and magical energy.",
    delivery: "cdn",
  },
  {
    id: "kinetic",
    label: "Kinetic",
    description: "Fast, punchy feedback with a modern game feel.",
    delivery: "cdn",
  },
  {
    id: "signal",
    label: "Signal",
    description: "Sci-fi and holographic interface sounds: glass tones, scans, and locks.",
    delivery: "cdn",
  },
] as const;

export type SimulatorSoundPack = (typeof SIMULATOR_SOUND_PACKS)[number];
export type SimulatorSoundPackId = SimulatorSoundPack["id"];

export const SIMULATOR_SOUND_PACK_STORAGE_KEY = "matchmaking.player.soundPack";
export const DEFAULT_SOUND_PACK: SimulatorSoundPackId = "original";

export function normalizeSoundPack(
  value: unknown,
  fallback: SimulatorSoundPackId = DEFAULT_SOUND_PACK,
): SimulatorSoundPackId {
  return SIMULATOR_SOUND_PACKS.find(({ id }) => id === value)?.id ?? fallback;
}

const SOUND_PACK_CDN_BASE = (
  import.meta.env.VITE_SIMULATOR_SOUND_ASSET_BASE ??
  "https://cdn.tcg.online/public/audio/simulator/v1"
).replace(/\/$/, "");

export function simulatorSoundAssetUrl(
  packId: Exclude<SimulatorSoundPackId, "original" | "kenney-casino" | "kenney-sci-fi">,
  cue: SimulatorAudioCueId,
): string {
  return `${SOUND_PACK_CDN_BASE}/${packId}/${cue}.wav`;
}
