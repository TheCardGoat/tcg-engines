import { fromDeckToCardInstances } from "@tcg/lorcana-cards";
import { getAllCardsSync, getLorcanaCardCatalogSync } from "@tcg/lorcana-cards/cards/sync";
import { resolveLorcanaDeckListTextFromPool } from "@tcg/lorcana-cards/deck-list-resolver";
import {
  createInMemoryTransportPair,
  createLorcanaClient,
  createPlayerId,
  LorcanaServer,
  type LorcanaEngineInit,
  type LorcanaMatchState,
} from "@tcg/lorcana-engine";

export function createPracticeSession(deckLists: readonly [string, string], seed: string) {
  const players = [{ id: createPlayerId("player_one") }, { id: createPlayerId("player_two") }];
  const decks = deckLists.map((text, index) => {
    const { resolvedCards, diagnostics } = resolveLorcanaDeckListTextFromPool(
      text,
      getAllCardsSync(),
    );
    if (
      !resolvedCards.length ||
      diagnostics.malformedLines.length ||
      diagnostics.unresolvedNames.length
    )
      throw new Error(`Player ${index + 1} has an invalid deck list.`);
    return {
      owner: players[index]!.id,
      deck: resolvedCards.map(({ card, quantity }) => ({ cardId: card.id, qty: quantity })),
    };
  });

  const config = {
    seed,
    players,
    cardsMaps: fromDeckToCardInstances(decks),
    cardCatalog: getLorcanaCardCatalogSync(),
    goingFirst: players[0]!.id,
  };
  return connectPracticeSession(config);
}

export function restorePracticeSession(
  state: LorcanaMatchState,
  cardsMaps: LorcanaEngineInit["cardsMaps"],
  preserveClock = false,
) {
  const players = state.ctx.playerIds.map((id) => ({ id }));
  const config = {
    seed: state.ctx.random.seed,
    players,
    cardsMaps,
    matchID: state.ctx.matchID,
    gameID: state.ctx.gameID,
    goingFirst: players[0]!.id,
    cardCatalog: getLorcanaCardCatalogSync(),
  };
  return connectPracticeSession(
    config,
    preserveClock ? state : { ...state, ctx: { ...state.ctx, time: { mode: "none" } } },
  );
}

function connectPracticeSession(config: LorcanaEngineInit, state?: LorcanaMatchState) {
  const { players } = config;
  const server = new LorcanaServer({ ...config, _skipInitialization: Boolean(state) });
  if (state) server.loadState(state);
  const clients = players.map((player) => {
    const transport = createInMemoryTransportPair();
    server.acceptConnection(player.id, transport.server);
    const client = createLorcanaClient({
      ...config,
      playerId: player.id,
      role: "player",
      transport: transport.client,
      skipOptimisticState: true,
    });
    client.connectSync();
    return client;
  });

  return {
    server,
    clients,
    cardsMaps: config.cardsMaps,
    dispose() {
      for (const client of clients) void client.dispose();
      void server.dispose();
    },
  };
}
