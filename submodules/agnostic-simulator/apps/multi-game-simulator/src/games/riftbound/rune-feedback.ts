import { cardController, manualBranch } from "@tcg/riftbound-tabletop";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";

/** Only confirmed, new tabletop actions produce feedback; hydration and fixture resets do not. */
export function runeFeedback(
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
  player: string,
) {
  const activity = after.activity.at(-1);
  const changed =
    manualBranch(before) === manualBranch(after) &&
    !!activity &&
    activity.id !== before.activity.at(-1)?.id &&
    !before.activity.some((entry) => entry.id === activity.id);
  const oldDeck = before.zoneOrder[`${player}:runeDeck`] ?? [];
  const newDeck = after.zoneOrder[`${player}:runeDeck`] ?? [];
  const shuffled =
    changed &&
    oldDeck.length > 1 &&
    oldDeck.length === newDeck.length &&
    ((oldDeck.every((id) => newDeck.includes(id)) && oldDeck.some((id, i) => id !== newDeck[i])) ||
      ((before.manual?.pileRevisions[player + ":runeDeck"] ?? 0) !==
        (after.manual?.pileRevisions[player + ":runeDeck"] ?? 0) &&
        activity.summary.split(", ").some((op) => op === "shuffle" || op === "shuffle pile")));
  const channeled: string[] = [];
  const cues = new Set<SimulatorAudioCueId>();
  if (shuffled) cues.add("deck.shuffle");
  if (changed) {
    for (const card of Object.values(after.cards)) {
      if (cardController(card) !== player) continue;
      const prior = before.cards[card.id];
      if (!prior) {
        if (card.zone === "runes" && newDeck.length < oldDeck.length) {
          channeled.push(card.id);
          cues.add("card.reveal");
        }
        continue;
      }
      if (prior.zone === "runeDeck" && card.zone === "runes") {
        channeled.push(card.id);
        cues.add("card.reveal");
      } else if (prior.zone === "runes" && card.zone === "runeDeck") {
        cues.add("card.move");
        cues.add("resource.spend");
      } else if (
        prior.zone === "runes" &&
        card.zone === "runes" &&
        prior.rotation !== card.rotation
      )
        cues.add(card.rotation % 180 ? "resource.spend" : "resource.gain");
    }
    const oldRunes = before.zoneOrder[`${player}:runes`] ?? [],
      newRunes = after.zoneOrder[`${player}:runes`] ?? [];
    if (newDeck.length > oldDeck.length && oldRunes.some((id) => !newRunes.includes(id)))
      cues.add("card.move");
    const a = before.runePools?.[player];
    const b = after.runePools?.[player];
    const amount = (pool: typeof a) =>
      (pool?.energy ?? 0) + Object.values(pool?.power ?? {}).reduce((n, v) => n + v, 0);
    // Funding a pool by using a rune is one resource gesture, not a spend
    // followed by a second gain chime layered over it.
    if (amount(b) > amount(a) && !cues.has("resource.spend")) cues.add("resource.gain");
    if (amount(b) < amount(a)) cues.add("resource.spend");
  }
  const order = after.zoneOrder[`${player}:runes`] ?? [];
  channeled.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return { changed, shuffled, channeled, cues: [...cues] };
}
