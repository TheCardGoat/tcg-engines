import type { GameState, PlayerId, LogEntry } from "@tcg-engines/naruto-engine";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { useCommittedLogAudio } from "../../simulator/audio/useCommittedLogAudio";

export function useNarutoAudio(
  state: GameState | null,
  viewer: PlayerId | null,
  gameId?: string,
  silent = false,
) {
  useCommittedLogAudio({
    entries: state?.log,
    version: state?.log.length ?? 0,
    scope: gameId ? gameId + ":" + viewer : "practice",
    silent: silent || !viewer,
    cues: (entries) => {
      if (!viewer) return [];
      return entries.flatMap((entry) => narutoAudioCueForLog(entry, viewer) ?? []);
    },
  });
}

export function narutoAudioCueForLog(
  entry: Pick<LogEntry, "actor" | "key">,
  viewer: PlayerId,
): SimulatorAudioCueId | null {
  switch (entry.key) {
    case "log.draw":
      return "card.draw";
    case "log.summon":
    case "log.summonFromTrash":
    case "log.setSupport":
    case "log.playFromHand":
      return "card.play";
    case "log.declareAttack":
      return "combat.start";
    case "log.hitLeader":
    case "log.hitCharacter":
      return "combat.hit";
    case "log.characterTrashed":
      return "card.destroy";
    case "log.lifeCost":
      return "life.loss";
    case "log.lifeGain":
      return "life.gain";
    case "log.turnStart":
      return "turn.change";
    case "log.reveal":
      return "card.reveal";
    case "log.victory":
      return entry.actor === viewer ? "game.win" : "game.loss";
    default:
      return null;
  }
}
