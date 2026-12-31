import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
  type RiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";
import {
  officialRiftboundFixtureCards,
  officialBoardFixtureCards,
  type OfficialRiftboundFixtureCard,
} from "./officialFixtureCards";
import { runeFixtureCards } from "./runeFixtureCards";

/** Manual presentation data only. Do not import route or automated engine modules here. */
export function createFixtureState(
  cards: readonly [
    OfficialRiftboundFixtureCard,
    OfficialRiftboundFixtureCard,
    OfficialRiftboundFixtureCard,
    OfficialRiftboundFixtureCard,
    OfficialRiftboundFixtureCard,
    OfficialRiftboundFixtureCard,
  ],
): RiftboundClientMatchStateV1 {
  const cardInstances = Object.fromEntries(
    cards.map((card, index) => [`fixture-${index < 3 ? "p1" : "p2"}-${index % 3}`, card.id]),
  );
  const owners = {
    p1: ["fixture-p1-0", "fixture-p1-1", "fixture-p1-2"],
    p2: ["fixture-p2-0", "fixture-p2-1", "fixture-p2-2"],
  };
  let state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances, owners },
    Object.fromEntries(cards.map((card) => [card.id, card.definition])),
  );
  const placements = [
    ["fixture-p1-0", "play"],
    ["fixture-p1-1", "deck"],
    ["fixture-p1-2", "deck"],
    ["fixture-p2-0", "play"],
    ["fixture-p2-1", "deck"],
    ["fixture-p2-2", "deck"],
  ] as const;
  for (const [cardId, zone] of placements) {
    const actorId = cardId.includes("p1") ? "p1" : "p2";
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "move_card",
      cardId,
      zone,
      actorId,
      actionId: `setup:${cardId}`,
      at: 0,
    });
    if (zone === "play") {
      state = reduceRiftboundClientMatchStateV1(state, {
        type: "set_face",
        cardId,
        face: "up",
        actorId,
        actionId: `setup:reveal:${cardId}`,
        at: 0,
      });
    }
  }
  for (const playerId of state.players) {
    const extras = [
      officialBoardFixtureCards.find((card) => card.definition.cardType === "Legend")!,
      officialBoardFixtureCards.find((card) => card.definition.cardType === "Rune")!,
      officialBoardFixtureCards[playerId === "p1" ? 0 : 1]!,
    ];
    for (const [index, card] of extras.entries()) {
      state.cardDefinitions[card.id] = card.definition;
      const zone =
        card.definition.cardType === "Battlefield"
          ? "battlefields"
          : card.definition.cardType === "Legend"
            ? "legend"
            : "runes";
      const id = `board-${playerId}-${index}`;
      state.cards[id] = {
        id,
        cardId: card.id,
        ownerId: playerId,
        zone,
        face: "up",
        rotation: 0,
        position: { x: 0, y: 0 },
        counters: {},
      };
      (state.zoneOrder[`${playerId}:${zone}`] ??= []).push(id);
    }
    for (const [index, zone] of (
      ["base", "champion", "hand", "hand", "runeDeck"] as const
    ).entries()) {
      const card =
        zone === "runeDeck"
          ? officialBoardFixtureCards.find((card) => card.definition.cardType === "Rune")!
          : cards[playerId === "p1" ? 1 : 4]!;
      const id = `board-unit-${playerId}-${index}`;
      state.cards[id] = {
        id,
        cardId: card.id,
        ownerId: playerId,
        zone,
        face: zone === "runeDeck" ? "down" : "up",
        rotation: 0,
        position: { x: 0, y: 0 },
        counters: {},
      };
      (state.zoneOrder[`${playerId}:${zone}`] ??= []).push(id);
    }
  }
  return { ...state, scores: { p1: 3, p2: 2 }, activity: [] };
}

/** Dense, deterministic presentation fixture; not a legal constructed deck. */
export function createPopulatedFixtureState(baseCount = 3): RiftboundClientMatchStateV1 {
  const state = createFixtureState(officialRiftboundFixtureCards);
  for (const player of state.players) {
    for (const [zone, count] of [
      ["hand", 7],
      ["runes", 6],
      ["base", baseCount],
      ["play", 3],
      ["battlefieldTwo", 3],
      ["discard", 3],
      ["deck", 25],
      ["runeDeck", 6],
    ] as const) {
      const existing = Object.values(state.cards).filter(
        (card) => card.ownerId === player && card.zone === zone,
      );
      for (let index = existing.length; index < count; index++) {
        const definition =
          zone === "runes" || zone === "runeDeck"
            ? officialBoardFixtureCards.find((card) => card.definition.cardType === "Rune")!
            : officialRiftboundFixtureCards[
                (index + (player === "p1" ? 0 : 3)) % officialRiftboundFixtureCards.length
              ]!;
        const id = `populated-${player}-${zone}-${index}`;
        state.cardDefinitions[definition.id] = definition.definition;
        state.cards[id] = {
          id,
          cardId: definition.id,
          ownerId: player,
          zone,
          face: zone === "deck" || zone === "runeDeck" ? "down" : "up",
          rotation: (zone === "runes" || zone === "play") && index === 1 ? 90 : 0,
          counters: zone === "play" && index === 2 ? { might: 2 } : {},
          position: { x: 0, y: 0 },
        };
        (state.zoneOrder[`${player}:${zone}`] ??= []).push(id);
      }
    }
  }
  return state;
}

/** Resource presentation scenarios, not constructed-deck validation fixtures. */
export function createRuneResourceFixture(scenario: string): RiftboundClientMatchStateV1 {
  const state = createPopulatedFixtureState();
  for (const card of runeFixtureCards) state.cardDefinitions[card.id] = card.definition;
  for (const player of state.players) {
    const ids = Object.values(state.cards)
      .filter(
        (card) => card.ownerId === player && (card.zone === "runes" || card.zone === "runeDeck"),
      )
      .map((card) => card.id);
    state.zoneOrder[`${player}:runes`] = [];
    state.zoneOrder[`${player}:runeDeck`] = [];
    ids.forEach((id, index) => {
      const card = state.cards[id]!;
      const definition =
        scenario === "crowded"
          ? runeFixtureCards[index % 6]!
          : runeFixtureCards[index % 2 === 0 ? 3 : 2]!;
      card.cardId = definition.id;
      card.zone =
        scenario === "empty"
          ? "runeDeck"
          : scenario === "crowded" || index < 6
            ? "runes"
            : "runeDeck";
      card.face = card.zone === "runeDeck" ? "down" : "up";
      card.rotation = card.zone === "runes" && (scenario === "exhausted" || index === 1) ? 90 : 0;
      state.zoneOrder[`${player}:${card.zone}`]!.push(id);
    });
    state.runePools ??= {};
    state.runePools[player] =
      scenario === "pool"
        ? { energy: 2, power: { Body: 1, Mind: 1, Universal: 1 } }
        : scenario === "crowded"
          ? {
              energy: 2,
              power: { Fury: 1, Calm: 1, Mind: 1, Body: 1, Chaos: 1, Order: 1, Universal: 1 },
            }
          : { energy: 0, power: {} };
  }
  return state;
}
