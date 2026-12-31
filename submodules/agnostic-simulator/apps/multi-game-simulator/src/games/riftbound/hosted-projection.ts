import { clientMoveLog } from "./client-move-log";
import { cardLocation } from "@tcg/riftbound-tabletop";
import { getRiftboundCardName, riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { RiftboundAutomatedViewer } from "@tcg/riftbound-server-adapter/automated-view-contract";
import { manualState, tokenArtwork, RIFTBOUND_POWER_TYPES } from "@tcg/riftbound-tabletop";
import type {
  RiftboundClientMatchStateV1,
  RiftboundTableZone,
  RiftboundClientCardV1,
} from "@tcg/riftbound-tabletop";

/** Reuse the arena artwork/layout while keeping manual tabletop mutations disabled. */
export function projectRiftboundHosted(
  snapshot: RiftboundAutomatedViewer,
  viewer: "p1" | "p2" = "p1",
): RiftboundClientMatchStateV1 {
  const view = snapshot.game;
  const result: RiftboundClientMatchStateV1 = {
    schemaVersion: 1,
    runtimeProfile: "automated-hosted",
    zoneMightPreviews: snapshot.zoneMightPreviews,
    players: ["p1", "p2"],
    cards: {},
    cardDefinitions: {},
    zoneOrder: {},
    scores: { p1: view.players.p1.points, p2: view.players.p2.points },
    targetScore: view.victoryScore,
    statements: [],
    activity: [],
    moveLog: (view.moveLog ?? []).map(clientMoveLog),
    turn: { number: view.turn, actorId: view.turnPlayer, startedAt: null },
    ...(view.winner
      ? { terminal: { winnerId: view.winner, reason: "Game over", endedAt: 0 } }
      : {}),
  };
  function add(card: RiftboundClientCardV1) {
    result.cards[card.id] = card;
    (result.zoneOrder[`${cardLocation(card)}:${card.zone}`] ??= []).push(card.id);
    if (!card.cardId || result.cardDefinitions[card.cardId]) return;
    const printed = getGameplayCard(card.cardId);
    const catalog = riftboundCardsByCanonicalId.get(card.cardId);
    result.cardDefinitions[card.cardId] = {
      name: getRiftboundCardName(card.cardId, printed.name),
      cardType: printed.kind,
      domains: [...printed.domains],
      might: printed.might,
      tags: [...printed.tags],
      effectText: catalog?.effectTextPlain,
      rulesText: catalog?.rulesTextPlain ?? catalog?.effectTextPlain,
      energy: printed.cost?.energy,
      power: printed.cost?.power,
      imageUrl:
        catalog?.printings[0]?.imageUrl ?? (printed.token ? tokenArtwork(printed.name) : undefined),
    };
  }
  function visibleCard(card: RiftboundAutomatedViewer["game"]["cards"][number]) {
    const definition = getGameplayCard(card.cardId);
    let zone: RiftboundTableZone;
    switch (card.zone) {
      case "chain":
      case "banished":
        zone = card.zone;
        break;
      case "hand":
        zone = "hand";
        break;
      case "legend":
        zone = "legend";
        break;
      case "champion":
        zone = "champion";
        break;
      case "trash":
        zone = "discard";
        break;
      default:
        zone =
          definition.kind === "rune"
            ? "runes"
            : card.location === "battlefield:0"
              ? "play"
              : card.location === "battlefield:1"
                ? "battlefieldTwo"
                : card.location === "battlefield:2"
                  ? "battlefieldThree"
                  : "base";
    }
    add({
      id: card.id,
      cardId: card.cardId,
      ownerId: card.owner,
      controllerId: card.controller,
      locationId:
        card.location === "p1:base" ? "p1" : card.location === "p2:base" ? "p2" : card.controller,
      attachedTo: card.attachedTo?.id,
      token: definition.token,
      zone,
      face: "up",
      rotation: card.zone === "board" && !card.ready ? 90 : 0,
      position: { x: 0, y: 0 },
      // The shared badge adds the recorded Buff separately. The engine owns the total.
      mightOverride:
        definition.kind === "unit"
          ? (snapshot.effectiveMightByCard[card.id] ?? (definition.might ?? 0) + card.buff) -
            card.buff
          : undefined,
      buff: card.buff,
      counters: {
        ...(card.damage ? { damage: card.damage } : {}),
        ...(card.empowered || card.empowermentCount
          ? { empowered: card.empowermentCount ?? 1 }
          : {}),
        ...(card.stunned ? { stunned: 1 } : {}),
        ...(definition.kind === "unit" &&
        (snapshot.effectiveMightByCard[card.id] ?? (definition.might ?? 0) + card.buff) !==
          (definition.might ?? 0) + card.buff
          ? {
              might:
                (snapshot.effectiveMightByCard[card.id] ?? (definition.might ?? 0) + card.buff) -
                (definition.might ?? 0) -
                card.buff,
            }
          : {}),
      },
    });
  }
  for (const card of [...view.cards, ...(view.players[viewer].hand ?? [])]) visibleCard(card);
  view.hidden.forEach((card, index) =>
    add({
      // Keep the same display node when terminal disclosure reveals an opponent's card.
      id:
        "id" in card && (card.controller === viewer || "cardId" in card)
          ? card.id
          : `concealed:${index}`,
      cardId: "cardId" in card ? card.cardId : "",
      ownerId: card.controller,
      zone:
        card.location === "battlefield:0"
          ? "play"
          : card.location === "battlefield:2"
            ? "battlefieldThree"
            : "battlefieldTwo",
      hiddenAt:
        card.location === "battlefield:0"
          ? "play"
          : card.location === "battlefield:2"
            ? "battlefieldThree"
            : "battlefieldTwo",
      face: view.winner ? "up" : "down",
      rotation: 0,
      position: { x: 0, y: 0 },
      counters: {},
    }),
  );
  for (const player of ["p1", "p2"] as const) {
    for (const [zone, count] of [
      ["deck", view.players[player].deckCount],
      ["runeDeck", view.players[player].runeDeckCount],
      ["hand", view.players[player].hand === undefined ? view.players[player].handCount : 0],
    ] as const) {
      for (let i = 0; i < count; i++)
        add({
          id: `${player}:${zone}:${i}`,
          cardId: "",
          ownerId: player,
          zone,
          face: "down",
          rotation: 0,
          position: { x: 0, y: 0 },
          counters: {},
        });
    }
  }
  result.runePools = {};
  for (const player of ["p1", "p2"] as const) {
    result.runePools[player] = {
      energy: view.players[player].energy,
      power: Object.fromEntries(
        RIFTBOUND_POWER_TYPES.map((type) => [
          type,
          Object.entries(view.players[player].power).find(
            ([key]) => key === type.toLowerCase(),
          )?.[1] ?? 0,
        ]),
      ),
    };
  }
  view.battlefields.forEach((field, index) => {
    manualState(result).fields[
      index === 0 ? "play" : index === 1 ? "battlefieldTwo" : "battlefieldThree"
    ] = { controllerId: field.controller };
    add({
      id: field.id,
      cardId: field.cardId,
      ownerId: field.owner,
      zone: "battlefields",
      battlefieldZone: index === 0 ? "play" : index === 1 ? "battlefieldTwo" : "battlefieldThree",
      face: "up",
      rotation: 0,
      position: { x: 0, y: 0 },
      counters: {},
    });
  });
  return result;
}
