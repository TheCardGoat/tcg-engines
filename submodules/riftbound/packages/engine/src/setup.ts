import { nameInStandardSets, type StandardSet } from "./standard-sets.ts";
import { registerLimitedDeck } from "./limited-deck.ts";
import type { LimitedRegistration } from "./limited-deck.ts";
import {
  riftboundConstructedPolicy,
  riftboundConstructedBan,
  hasCardKind,
  hasAnyCardKind,
} from "@tcg/riftbound-types";
import {
  getGameplayCard,
  gameplayCardsById,
  previewCardsById,
  limitedBlankBattlefieldId,
} from "@tcg/riftbound-cards/gameplay";
import type { RiftboundConstructedFormat } from "@tcg/riftbound-types";
import type {
  CardInstance,
  DeckList,
  GameConfig,
  GameState,
  PlayerId,
  PlayerState,
  Zone,
} from "./types.ts";
import { random, shuffle } from "./random.ts";

/** Choices are finite deckbuilding data, not cards in any in-game zone (103.1, 440.3.c). */
export function extraLegendIssues(
  cards: readonly string[],
  choices: readonly string[],
  starting?: string,
): string[] {
  const errors: string[] = [];
  const limit = Math.max(
    0,
    ...cards.map((id) => getGameplayCard(id).behavior?.additionalLegendChoices ?? 0),
  );
  if (choices.length > limit) errors.push(`Deck permits at most ${limit} extra legends`);
  const names = new Set(starting ? [getGameplayCard(starting).name] : []);
  for (const id of choices) {
    try {
      const card = getGameplayCard(id);
      if (!hasCardKind(card, "legend") || card.token)
        errors.push(`Extra choice must be a non-token legend: ${id}`);
      if (!card.behavior) errors.push(`Unsupported extra legend: ${id}`);
      if (names.has(card.name))
        errors.push("Extra legends must have different names, including the starting legend");
      names.add(card.name);
    } catch {
      errors.push(`Unknown extra legend: ${id}`);
    }
  }
  return errors;
}

/** Constructed sideboarding preserves each seat's complete registered card pool. */
export function sideboardExchangeIssue(before: DeckList, after: DeckList): string | undefined {
  if (
    after.main.length !== before.main.length ||
    (after.sideboard?.length ?? 0) !== (before.sideboard?.length ?? 0)
  )
    return "Sideboard exchanges must be one for one";
  const pool = (deck: DeckList) => [deck.champion, ...deck.main, ...(deck.sideboard ?? [])].sort();
  const expected = pool(before);
  if (pool(after).some((id, index) => id !== expected[index]))
    return "Use only cards from the registered Main Deck and sideboard";
}

export function deckIssues(
  deck: DeckList,
  constructed = true,
  format?: RiftboundConstructedFormat,
  banList?: GameConfig["banList"],
  standardSets?: readonly StandardSet[],
): string[] {
  const errors: string[] = [];
  const ids = [
    deck.legend,
    deck.champion,
    ...deck.main,
    ...(deck.sideboard ?? []),
    ...deck.runes,
    ...deck.battlefields,
  ];
  if (ids.includes(limitedBlankBattlefieldId))
    errors.push("Blank battlefields are only available in Limited");
  const cards = [...ids, ...(deck.collection ?? [])];
  if (constructed || format) {
    if (deck.collection?.length) errors.push("Collections are for preview games only");
    for (const id of [...cards, ...(deck.additionalLegends ?? [])])
      if (previewCardsById.has(id)) errors.push("Preview card: " + id);
  }
  // Extra legends have their own validation and diagnostics in extraLegendIssues.
  for (const id of cards) {
    try {
      if (!getGameplayCard(id).behavior) errors.push(`Unsupported card: ${id}`);
    } catch {
      errors.push(`Unknown card: ${id}`);
    }
  }
  if (errors.length) return [...new Set(errors)];
  const legend = getGameplayCard(deck.legend);
  const champion = getGameplayCard(deck.champion);
  errors.push(
    ...extraLegendIssues(
      [deck.champion, ...deck.main, ...(deck.sideboard ?? [])],
      deck.additionalLegends ?? [],
      deck.legend,
    ),
  );
  for (const id of deck.sideboard ?? [])
    if (
      !hasAnyCardKind(getGameplayCard(id), ["unit", "gear", "spell"]) ||
      getGameplayCard(id).token
    )
      errors.push(`Invalid sideboard card: ${id}`);
  if (!hasCardKind(legend, "legend")) errors.push("Legend must be a legend card");
  if (
    !hasCardKind(champion, "unit") ||
    !champion.champion ||
    !champion.tags.some((tag) => legend.tags.includes(tag))
  )
    errors.push("Chosen champion must match the legend's champion tag");
  if (format) {
    if (deck.main.length + 1 !== 40)
      errors.push(
        `${format === "2v2" ? "2v2" : "Standard"} main deck including chosen champion requires exactly 40 cards`,
      );
    if (standardSets) {
      for (const id of new Set([...ids, ...(deck.additionalLegends ?? [])])) {
        const card = gameplayCardsById.get(id);
        if (card && !nameInStandardSets(card.name, standardSets))
          errors.push(`No legal Standard printing for ${card.name}`);
      }
    }
    for (const id of ids) {
      const ban = riftboundConstructedBan(getGameplayCard(id).name, format, banList);
      if (ban) errors.push(`Banned in ${format}: ${ban}`);
    }
  }
  if (constructed && (deck.sideboard?.length ?? 0) > 10)
    errors.push("Constructed sideboard permits at most 10 cards");
  if (constructed && deck.main.length + 1 < 40)
    errors.push("Main deck including chosen champion requires at least 40 cards");
  if (constructed && deck.runes.length !== 12) errors.push("Rune deck requires exactly 12 runes");
  if (constructed && deck.battlefields.length !== 3)
    errors.push(
      format === "2v2"
        ? "2v2 deck requires three battlefields"
        : "Duel deck requires three battlefields",
    );
  if (!deck.battlefields.length) errors.push("At least one battlefield is required");
  const names = new Map<string, number>();
  const uniqueNames = new Set<string>();
  const unlimitedNames = new Set<string>();
  let signatures = 0;
  for (const id of [deck.champion, ...deck.main, ...(deck.sideboard ?? [])]) {
    const card = getGameplayCard(id);
    if (!hasAnyCardKind(card, ["unit", "gear", "spell"]) || card.token)
      errors.push(`Invalid main deck card: ${id}`);
    names.set(card.name, (names.get(card.name) ?? 0) + 1);
    if (card.behavior?.keywords?.unique) uniqueNames.add(card.name);
    if (card.behavior?.unlimitedDeckCopies) unlimitedNames.add(card.name);
    if (card.signature) {
      signatures++;
      if (!card.tags.some((tag) => legend.tags.includes(tag)))
        errors.push(`Signature does not match legend: ${id}`);
    }
  }
  if (constructed && [...names].some(([name, count]) => count > 3 && !unlimitedNames.has(name)))
    errors.push(
      "At most three copies of each full card name, including chosen champion and sideboard",
    );
  if (constructed)
    for (const name of uniqueNames)
      if ((names.get(name) ?? 0) > 1) errors.push(`At most one copy of Unique card: ${name}`);
  if (constructed && signatures > 3) errors.push("At most three signature cards in total");
  for (const id of ids) {
    if (getGameplayCard(id).domains.some((domain) => !legend.domains.includes(domain)))
      errors.push(`Outside legend domain identity: ${id}`);
  }
  if (deck.runes.some((id) => !hasCardKind(getGameplayCard(id), "rune")))
    errors.push("Rune deck may contain only runes");
  if (
    deck.battlefields.some(
      (id) => !hasCardKind(getGameplayCard(id), "battlefield") || getGameplayCard(id).token,
    )
  )
    errors.push("Battlefields must be non-token battlefield cards");
  if (
    new Set(deck.battlefields.map((id) => getGameplayCard(id).name)).size !==
    deck.battlefields.length
  )
    errors.push("Battlefields must have different names");
  return [...new Set(errors)];
}
const emptyPlayer = (): PlayerState => ({
  deck: [],
  runeDeck: [],
  hand: [],
  trash: [],
  points: 0,
  xp: 0,
  turns: 0,
  played: 0,
  finalized: 0,
  scored: [],
  energy: 0,
  spellEnergy: 0,
  power: {},
  enterReady: false,
});
export function createInstance(
  state: GameState,
  cardId: string,
  player: PlayerId,
  zone: Zone,
): CardInstance {
  const card: CardInstance = {
    id: `card:${state.nextId++}`,
    cardId,
    owner: player,
    controller: player,
    zone,
    ready: true,
    damage: 0,
    buff: 0,
    stunned: false,
    abilityTimestamp: zone === "board" ? state.nextId++ : undefined,
    version: 0,
    modifiers: [],
    granted: {},
  };
  state.cards[card.id] = card;
  return card;
}
function setup(config: GameConfig, constructed: boolean): GameState {
  if (!Number.isInteger(config.seed)) throw new Error("Seed must be an integer");
  for (const deck of config.players) {
    const errors = deckIssues(
      deck,
      constructed,
      config.format,
      config.banList,
      config.standardSets,
    );
    if (errors.length) throw new Error(errors.join("; "));
    if (deck.main.length < 4) throw new Error("Setup requires at least four main-deck cards");
  }
  if (config.battlefields)
    for (const [index, deck] of config.players.entries())
      if (!deck.battlefields.includes(config.battlefields[index]))
        throw new Error("Selected battlefield must belong to the registered deck");
  const state = initializeGame(config);
  if (config.format === "standard")
    state.standardPolicy = {
      banList: config.banList ?? riftboundConstructedPolicy.updatedAt,
      ...(config.standardSets && { sets: [...config.standardSets] }),
    };
  return state;
}

type StartingDeck = Omit<DeckList, "legend" | "champion"> &
  Partial<Pick<DeckList, "legend" | "champion">>;
export function createEmptyGameState(seed: number): GameState {
  return {
    schemaVersion: 1,
    rulesVersion: "2026-10-09",
    rng: seed >>> 0 || 0x9e3779b9,
    nextId: 1,
    cards: {},
    players: { p1: emptyPlayer(), p2: emptyPlayer() },
    battlefields: [],
    firstPlayer: "p1",
    turnPlayer: "p1",
    turn: 0,
    phase: "mulligan",
    mulligans: [],
    priority: "p1",
    chain: [],
    passes: 0,
    triggers: [],
    orderedTriggers: [],
    tasks: [],
    events: [],
    moveLog: [],
  };
}
function initializeGame(
  config: Pick<GameConfig, "seed" | "firstPlayer" | "battlefields"> & {
    players: readonly [StartingDeck, StartingDeck];
  },
): GameState {
  const state = createEmptyGameState(config.seed);
  state.firstPlayer = config.firstPlayer ?? (random(state) < 0.5 ? "p1" : "p2");
  state.turnPlayer = state.priority = state.firstPlayer;
  for (const [index, deck] of config.players.entries()) {
    const player: PlayerId = index === 0 ? "p1" : "p2";
    const p = state.players[player];
    if (deck.collection) p.collection = [...deck.collection];
    p.sideboard = [...(deck.sideboard ?? [])];
    if (deck.additionalLegends) p.additionalLegends = [...deck.additionalLegends];
    if (deck.legend !== undefined) createInstance(state, deck.legend, player, "legend");
    if (deck.champion !== undefined)
      p.chosenChampion = createInstance(state, deck.champion, player, "champion").id;
    if (deck.legend === undefined || deck.champion === undefined) p.limitedOpeningDraw = true;
    p.deck = shuffle(
      state,
      deck.main.map((id) => createInstance(state, id, player, "deck").id),
    );
    p.runeDeck = shuffle(
      state,
      deck.runes.map((id) => createInstance(state, id, player, "runeDeck").id),
    );
    for (let i = 0; i < 4; i++) {
      const id = p.deck.shift()!;
      p.hand.push(id);
      state.cards[id].zone = "hand";
    }
    const cardId =
      config.battlefields?.[index] ??
      deck.battlefields[Math.floor(random(state) * deck.battlefields.length)];
    state.battlefields.push({
      id: index === 0 ? "battlefield:0" : "battlefield:1",
      cardId,
      owner: player,
    });
  }
  return state;
}
export const createGame = (config: GameConfig): GameState => setup(config, true);
/** Small test pools. Unformatted tests also accept previews and an explicit collection. */
export const createTestGame = (config: GameConfig): GameState => setup(config, false);

/** Start a Limited duel at mulligans, using registered slots in best of one or the revealed field in a series. */
export function createLimitedGame(
  players: readonly [LimitedRegistration, LimitedRegistration],
  seed: number,
  firstPlayer?: PlayerId,
  options?: { awaitingRoundStart?: boolean },
): GameState {
  if (!Number.isInteger(seed)) throw new Error("Seed must be an integer");
  if (
    players[0].pool.format !== players[1].pool.format ||
    players[0].pool.bestOf !== players[1].pool.bestOf
  )
    throw new Error("Both players must use the same Limited format and match length");
  const starting = (input: LimitedRegistration): StartingDeck => {
    const { deck, sideboard } = registerLimitedDeck(input.pool, input.deck);
    if (input.pool.bestOf === 3 && deck.battlefields.length !== 1)
      throw new Error("Reveal one battlefield per player before starting the game");
    return {
      ...deck,
      sideboard,
      battlefields: deck.battlefields.map((id) => id ?? limitedBlankBattlefieldId),
    };
  };
  const game = initializeGame({
    players: [starting(players[0]), starting(players[1])],
    seed,
    firstPlayer,
  });
  if (options?.awaitingRoundStart) game.awaitingRoundStart = true;
  return game;
}
