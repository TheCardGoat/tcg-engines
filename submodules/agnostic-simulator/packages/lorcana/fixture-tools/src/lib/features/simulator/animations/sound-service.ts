import {
  disposeSimulatorSoundService,
  playSimulatorSound,
  setSimulatorSoundPack,
  setSimulatorSoundVolume,
} from "@tcg/simulator-presentation/audio/sound-service";
import {
  DEFAULT_SOUND_PACK,
  SIMULATOR_SOUND_PACK_STORAGE_KEY,
  normalizeSoundPack,
} from "@tcg/simulator-presentation/audio/sound-packs";
import type { BoardMoveAnimationVariant } from "./board-move-animations.js";
import type { CardEffectKind } from "./card-effect-animations.js";
import type { OverlayAnnouncementKind } from "./overlay-announcement-animations.js";

export type SoundEffectId =
  | "draw"
  | "ink"
  | "play-character"
  | "play-character-shift"
  | "play-item"
  | "play-location"
  | "play-action"
  | "play-action-sing"
  | "move-to-location"
  | "quest"
  | "challenge"
  | "challenge-hit"
  | "banish"
  | "turn-change"
  | "concede"
  | "mulligan"
  | "activate-ability"
  | "sing"
  | "resolve-effect"
  | "victory"
  | "defeat"
  | "match-found"
  | "clock-tick";

// The Svelte regression board keeps its native event vocabulary. All
// recordings, synthesis, gains and mute behavior belong to the shared player.
const cues = {
  draw: "card.draw",
  ink: "resource.gain",
  "play-character": "card.play",
  "play-character-shift": "card.play",
  "play-item": "card.play",
  "play-location": "card.play",
  "play-action": "card.play",
  "play-action-sing": "card.play",
  "move-to-location": "card.move",
  quest: "card.exhaust",
  challenge: "combat.start",
  "challenge-hit": "combat.hit",
  banish: "card.destroy",
  "turn-change": "turn.change",
  concede: "phase.change",
  mulligan: "choice.confirm",
  "activate-ability": "effect.trigger",
  sing: "effect.trigger",
  "resolve-effect": "effect.trigger",
  victory: "game.win",
  defeat: "game.loss",
  "match-found": "choice.confirm",
  "clock-tick": "choice.confirm",
} satisfies Record<SoundEffectId, NonNullable<Parameters<typeof playSimulatorSound>[0]>>;

export function initSoundService(): void {
  if (typeof window === "undefined") return;
  let pack = DEFAULT_SOUND_PACK;
  try {
    pack = normalizeSoundPack(window.localStorage.getItem(SIMULATOR_SOUND_PACK_STORAGE_KEY));
  } catch {
    // Storage can be blocked even in a browser with sound enabled.
  }
  void setSimulatorSoundPack(pack).catch(() => undefined);
}

export {
  setSimulatorSoundVolume as setSoundVolume,
  disposeSimulatorSoundService as disposeSoundService,
};

export function playSound(id: SoundEffectId | null): void {
  if (id) playSimulatorSound(cues[id]);
}

// Parallel draws or plays in one animation frame should not stack the same sample.
export function playBoardMoveBatch(batch: readonly { variant: BoardMoveAnimationVariant }[]): void {
  const pending = new Set<(typeof cues)[SoundEffectId]>();
  for (const { variant } of batch) {
    const sound = boardMoveVariantToSoundId(variant);
    if (sound) pending.add(cues[sound]);
  }
  for (const cue of pending) playSimulatorSound(cue);
}

export function boardMoveVariantToSoundId(
  variant: BoardMoveAnimationVariant,
): SoundEffectId | null {
  switch (variant) {
    case "draw":
      return "draw";
    case "ink-faceDown":
    case "ink-faceUp":
      return "ink";
    case "play-character":
      return "play-character";
    case "play-character-shift":
      return "play-character-shift";
    case "play-item":
      return "play-item";
    case "play-location":
      return "play-location";
    case "play-action":
    case "play-action-preview":
      return "play-action";
    case "play-action-sing":
      return "play-action-sing";
    case "move-to-location":
      return "move-to-location";
    case "banish":
      return "banish";
    default:
      return null;
  }
}

export function cardEffectKindToSoundId(kind: CardEffectKind): SoundEffectId {
  return kind;
}

export function overlayKindToSoundId(kind: OverlayAnnouncementKind): SoundEffectId {
  return kind;
}
