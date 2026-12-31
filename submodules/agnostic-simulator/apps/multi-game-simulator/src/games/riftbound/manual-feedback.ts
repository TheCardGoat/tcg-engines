import { useEffect, useRef } from "react";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { cardController, type RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { useSimulatorAudio } from "../../simulator/audio";
import { runeFeedback } from "./rune-feedback";
/** A semantic batch emits each cue once. Replays, hydration and branch restoration stay quiet. */
export function manualFeedback(
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
  viewerId?: string,
): SimulatorAudioCueId[] {
  const latest = after.activity.at(-1);
  if (
    !latest ||
    before.activity.some((a) => a.id === latest.id) ||
    (before.manual?.branchId !== after.manual?.branchId && before.manual)
  )
    return [];
  if (viewerId && !before.terminal && after.terminal?.winnerId)
    return [after.terminal.winnerId === viewerId ? "game.win" : "game.loss"];
  const cues = new Set<SimulatorAudioCueId>();
  const operations = latest.summary.split(", ");
  if (operations.some((op) => op === "shuffle pile" || op === "shuffle" || op === "recycle trash"))
    cues.add("deck.shuffle");
  // Concealed pile revisions rotate wire handles: compare pile counts/partition, never canonical IDs.
  for (const owner of after.players) {
    const key = owner + ":deck";
    if (
      (after.zoneOrder[key]?.length ?? 0) > (before.zoneOrder[key]?.length ?? 0) &&
      !operations.includes("recycle trash")
    )
      cues.add("card.move");
    if (
      operations.includes("extract") &&
      (after.manual?.pileRevisions[key] ?? 0) !== (before.manual?.pileRevisions[key] ?? 0) &&
      (after.zoneOrder[key]?.length ?? 0) === (before.zoneOrder[key]?.length ?? 0)
    ) {
      const added =
        (after.manual?.recycled[key]?.length ?? 0) - (before.manual?.recycled[key]?.length ?? 0);
      cues.add(added > 1 ? "deck.shuffle" : "card.move");
    }
  }
  if (operations.some((op) => op === "reveal" || op === "set face")) cues.add("card.reveal");
  if (operations.includes("focus")) cues.add("phase.change");
  if (
    after.players.some((player) => (before.scores?.[player] ?? 0) !== (after.scores?.[player] ?? 0))
  )
    cues.add("counter.land");
  if (after.manual?.pendingTurn && after.manual.pendingTurn.id !== before.manual?.pendingTurn?.id)
    cues.add("turn.change");
  for (const owner of after.players)
    if (
      (after.zoneOrder[`${owner}:hand`]?.length ?? 0) >
        (before.zoneOrder[`${owner}:hand`]?.length ?? 0) &&
      (after.zoneOrder[`${owner}:deck`]?.length ?? 0) <
        (before.zoneOrder[`${owner}:deck`]?.length ?? 0)
    )
      cues.add("card.draw");
  for (const c of Object.values(after.cards)) {
    const old = before.cards[c.id];
    if (!old) {
      if (
        c.cardId !== "hidden" &&
        ["base", "play", "battlefieldTwo", "battlefieldThree", "chain"].includes(c.zone)
      )
        cues.add("card.play");
      else if (c.zone === "discard" || c.zone === "banished") cues.add("card.discard");
      continue;
    }
    if (["runes", "runeDeck"].includes(c.zone) || ["runes", "runeDeck"].includes(old.zone))
      continue;
    if (old.zone !== c.zone)
      cues.add(
        c.zone === "hand" && old.zone === "deck"
          ? "card.draw"
          : c.zone === "discard" || c.zone === "banished"
            ? "card.discard"
            : ["hand", "champion", "discard", "banished"].includes(old.zone) &&
                ["base", "play", "battlefieldTwo", "battlefieldThree", "chain"].includes(c.zone)
              ? "card.play"
              : "card.move",
      );
    else if (old.rotation % 180 !== c.rotation % 180)
      cues.add(c.rotation % 180 ? "card.exhaust" : "card.ready");
    if (
      old.zone === c.zone &&
      (old.attachedTo !== c.attachedTo || cardController(old) !== cardController(c))
    )
      cues.add("relation.change");
    if (
      old.zone === c.zone &&
      (old.face !== c.face || JSON.stringify(old.revealedTo) !== JSON.stringify(c.revealedTo))
    )
      cues.add("card.reveal");
    if (
      JSON.stringify(old.counters) !== JSON.stringify(c.counters) ||
      old.mightOverride !== c.mightOverride ||
      old.buff !== c.buff ||
      JSON.stringify(old.labels ?? []) !== JSON.stringify(c.labels ?? [])
    )
      cues.add("counter.land");
  }
  if ((after.manual?.chain.length ?? 0) > (before.manual?.chain.length ?? 0))
    cues.add("effect.trigger");
  if ((after.manual?.chain.length ?? 0) < (before.manual?.chain.length ?? 0))
    cues.add("phase.change");
  if (after.turn.number !== before.turn.number) cues.add("turn.change");
  if (
    after.manual?.lastRoll &&
    JSON.stringify(after.manual.lastRoll) !== JSON.stringify(before.manual?.lastRoll)
  )
    cues.add(after.manual.lastRoll.sides === 2 ? "random.coin" : "random.die");
  for (const player of after.players)
    for (const cue of runeFeedback(before, after, player).cues) cues.add(cue);
  return [...cues];
}
export function useManualFeedback(
  state: RiftboundClientMatchStateV1,
  readOnly: boolean,
  viewerId: string,
  cues?: readonly SimulatorAudioCueId[],
) {
  const previous = useRef(state),
    { playCue } = useSimulatorAudio();
  useEffect(() => {
    const before = previous.current;
    previous.current = state;
    if (before !== state && !readOnly && !document.hidden)
      for (const cue of cues ?? manualFeedback(before, state, viewerId)) playCue(cue);
  }, [state, readOnly, viewerId, playCue, cues]);
}
