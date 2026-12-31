import type { SimulatorAudioCueId } from "@tcg/protocol";
import type { SimulatorEventLogEntry } from "@tcg/simulator-contract";

function cueForMessage(key: string): SimulatorAudioCueId | undefined {
  if (key.startsWith("lorcana.move.playCard")) return "card.play";
  if (
    key.startsWith("lorcana.ability.activated") ||
    key.startsWith("lorcana.bag.resolve.completed")
  )
    return "effect.trigger";
  switch (key) {
    case "lorcana.setup.firstPlayerChosen":
    case "lorcana.setup.mulligan.count":
      return "choice.confirm";
    case "lorcana.card.inked":
    case "lorcana.outcome.cardInked":
    case "lorcana.outcome.cardInkedExerted":
    case "lorcana.outcome.privateCardInked":
    case "lorcana.outcome.privateCardInkedExerted":
      return "resource.gain";
    case "lorcana.move.quest":
    case "lorcana.move.questWithAll":
    case "lorcana.outcome.cardExerted":
      return "card.exhaust";
    case "lorcana.outcome.cardReadied":
      return "card.ready";
    case "lorcana.move.challenge":
      return "combat.start";
    case "lorcana.outcome.combatDamage":
    case "lorcana.outcome.effectDamage":
      return "combat.hit";
    case "lorcana.outcome.damagePrevented":
      return "damage.prevent";
    case "lorcana.outcome.cardsDrawn":
      return "card.draw";
    case "lorcana.outcome.cardBanished":
      return "card.destroy";
    case "lorcana.outcome.revealedCard":
      return "card.reveal";
    case "lorcana.move.moveCharacterToLocation":
    case "lorcana.outcome.cardReturnedToHand":
      return "card.move";
    case "lorcana.move.passTurn":
      return "turn.change";
  }
}

// Only projected public keys can produce feedback. Several lines of a move
// can describe the same contact (for example quest and exert).
export function lorcanaLogCues(entries: readonly Pick<SimulatorEventLogEntry, "sourceKey">[]) {
  const cues = new Set<SimulatorAudioCueId>();
  for (const entry of entries) {
    const cue = entry.sourceKey && cueForMessage(entry.sourceKey);
    if (cue) cues.add(cue);
  }
  return [...cues];
}
