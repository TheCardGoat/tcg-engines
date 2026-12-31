import { createHash } from "node:crypto";
import type { ServerEngineCreateInput } from "@tcg/shared/game-engine";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { standardGameContextSchema } from "./standard-preparation-contract";

/** Standard setup is prepared before manual gameplay starts; freeform never calls this. */
export function initializeStandardManualOpening(
  state: RiftboundClientMatchStateV1,
  input: ServerEngineCreateInput,
) {
  const parsed = standardGameContextSchema.safeParse(input.seriesContext);
  if (!parsed.success) {
    if (
      typeof input.seriesContext === "object" &&
      input.seriesContext !== null &&
      "kind" in input.seriesContext &&
      input.seriesContext.kind === "riftbound-standard-preparation"
    )
      throw new Error("Invalid Standard preparation context.");
    return;
  }
  const setup = parsed.data;
  if (
    state.players.length !== 2 ||
    Object.keys(setup.seats).length !== 2 ||
    state.players.some((id) => !setup.seats[id]) ||
    !input.firstTurnPlayerId ||
    !state.players.includes(input.firstTurnPlayerId)
  )
    throw new Error("Invalid Standard preparation seats or starter.");
  const names = (ids: string[]) => ids.map((id) => state.cardDefinitions[id]?.name ?? id);
  state.battlefieldSeries = { usedNamesByPlayer: {}, selectedNamesByPlayer: {} };
  let entropy = 0;
  const shuffle = (ids: string[]) => {
    for (let i = ids.length - 1; i > 0; i--) {
      const value = createHash("sha256")
        .update(`${input.seed}:standard-opening:${entropy++}`)
        .digest()
        .readUInt32BE(0);
      const j = value % (i + 1);
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    }
  };
  for (const owner of state.players) {
    const seat = setup.seats[owner]!;
    const cards = Object.values(state.cards).filter((card) => card.ownerId === owner);
    const champion = cards.find((card) => card.cardId === seat.champion && card.zone === "deck");
    const field = cards.find(
      (card) => card.cardId === seat.battlefield && card.zone === "battlefields",
    );
    if (!champion || !field) throw new Error("Prepared champion or battlefield is not registered.");
    champion.zone = "champion";
    champion.face = "up";
    for (const card of cards.filter((card) => card.zone === "battlefields"))
      card.face = card.id === field.id ? "up" : "down";
    const deck = cards.filter((card) => card.zone === "deck").map((card) => card.id);
    const runes = cards.filter((card) => card.zone === "runeDeck").map((card) => card.id);
    if (deck.length !== 39 || runes.length !== 12)
      throw new Error("Invalid Standard opening deck sizes.");
    shuffle(deck);
    shuffle(runes);
    const hand = deck.splice(0, 4);
    for (const id of hand) {
      state.cards[id]!.zone = "hand";
      state.cards[id]!.face = "up";
    }
    state.zoneOrder[`${owner}:deck`] = deck;
    state.zoneOrder[`${owner}:runeDeck`] = runes;
    state.zoneOrder[`${owner}:champion`] = [champion.id];
    state.zoneOrder[`${owner}:hand`] = hand;
    state.battlefieldSeries.usedNamesByPlayer[owner] = names(seat.usedBattlefields);
    state.battlefieldSeries.selectedNamesByPlayer[owner] = names([seat.battlefield])[0]!;
  }
  state.turn = { number: 1, actorId: input.firstTurnPlayerId, startedAt: null };
  state.standardOpening = {
    pending: [
      input.firstTurnPlayerId,
      ...state.players.filter((id) => id !== input.firstTurnPlayerId),
    ],
  };
}
