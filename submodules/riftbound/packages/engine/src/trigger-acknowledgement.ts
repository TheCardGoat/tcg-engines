import type { PlayerId, Zone } from "./types.ts";

/** Table judge's chronological observations for a single trigger (tournament 506.3). */
type TriggerObservation =
  | { type: "acknowledged"; player: PlayerId }
  | { type: "nextGameAction" | "turnEnded" }
  | { type: "requiredChoice"; legalChoices: number }
  | { type: "resource"; resource: "power" | "energy" | "xp"; before: number; after: number }
  | { type: "zone"; before: Zone; after: Zone }
  | {
      type:
        | "pointsChanged"
        | "runesChanged"
        | "buffAdded"
        | "mightBecameRelevant"
        | "drawOrDiscard"
        | "readyStateChanged"
        | "moved"
        | "affectedPublicInformationAsked"
        | "optionalTriggerDecision";
    };

export interface TriggerAcknowledgement {
  timing: "ordinary" | "startOfEachPlayersFirstBeginningPhase";
  observations: readonly TriggerObservation[];
}

export function triggerWasForgotten(player: PlayerId, record: TriggerAcknowledgement): boolean {
  let observable = false;
  for (const observation of record.observations) {
    switch (observation.type) {
      case "acknowledged":
        if (observation.player === player) return false;
        break;
      case "turnEnded":
        if (record.timing === "startOfEachPlayersFirstBeginningPhase") return true;
        break;
      case "nextGameAction":
        if (observable && record.timing === "ordinary") return true;
        break;
      case "requiredChoice":
        observable ||= observation.legalChoices > 0;
        break;
      case "resource":
        observable ||= observation.after > observation.before;
        break;
      case "zone":
        observable ||= observation.after !== observation.before;
        break;
      case "pointsChanged":
      case "runesChanged":
      case "buffAdded":
      case "mightBecameRelevant":
      case "drawOrDiscard":
      case "readyStateChanged":
      case "moved":
      case "affectedPublicInformationAsked":
      case "optionalTriggerDecision":
        observable = true;
        break;
      default:
        throw new Error("Unknown trigger observation");
    }
  }
  return false;
}
