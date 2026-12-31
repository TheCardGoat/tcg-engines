export * from "./deck";
import {
  buildDeck,
  defaultPreviewMatchup,
  deckIssues,
  practiceDeckIssues,
  type DeckList,
  type DeckIssue,
} from "./deck";
/**
 * Deck building/validation and initial game state construction.
 *
 * Preview deck legality: exactly 50 main-deck cards plus a separate Leader,
 * five identified Chakra cards, and one identified Summon card. Character/EX
 * cards match the Leader's color. Copy limits are intentionally provisional.
 */

import { pushLog } from "./log";
import { random, shuffle } from "./rng";
import { NARUTO_PREVIEW_RULES_PROFILE, PROVISIONAL_RULES } from "./rules";
import { startTurn } from "./reducer";
import { drawCards } from "./state-ops";
import type { CardInstance, GameState, PlayerId, PlayerState } from "./types";

export function createInstances(cardIds: readonly string[], prefix: string): CardInstance[] {
  return cardIds.map((cardId, i) => ({ uid: `${prefix}-${i}-${cardId}`, cardId }));
}

export function emptySlots(count: number): null[] {
  return Array.from({ length: count }, () => null);
}

export interface PlayerSetup {
  readonly player: PlayerState;
  readonly seed: number;
}

/** Build a player's starting state with a seeded, full main deck. */
export function createPlayerInstances(
  id: PlayerId,
  name: string,
  deck: DeckList,
  seed: number,
): PlayerSetup {
  return createPlayerInstancesWithValidation(id, name, deck, seed, deckIssues);
}

/** Build a practice player while enforcing only runtime-safe deck structure. */
export function createPracticePlayerInstances(
  id: PlayerId,
  name: string,
  deck: DeckList,
  seed: number,
): PlayerSetup {
  return createPlayerInstancesWithValidation(id, name, deck, seed, practiceDeckIssues);
}

function createPlayerInstancesWithValidation(
  id: PlayerId,
  name: string,
  deck: DeckList,
  seed: number,
  validate: (deck: DeckList) => DeckIssue[],
): PlayerSetup {
  const issues = validate(deck);
  if (issues.length > 0) {
    throw new Error(`Invalid Preview deck for ${id}: ${issues.join(", ")}`);
  }
  const shuffled = shuffle(createInstances(deck.cardIds, id), seed);
  const player: PlayerState = {
    id,
    name,
    leaderId: deck.leaderId,
    life: PROVISIONAL_RULES.startingLeaderLife,
    leaderRested: false,
    leaderAttacksUsed: 0,
    leaderCannotAttackUntilTurn: 0,
    deck: shuffled.items,
    hand: [],
    trash: [],
    characters: emptySlots(PROVISIONAL_RULES.characterSlotsShown),
    supports: emptySlots(PROVISIONAL_RULES.supportSlots),
    chakra: deck.chakraCardIds.map((cardId, i) => ({
      uid: `${id}-chakra-${i}-${cardId}`,
      cardId,
      faceUp: true,
    })),
    summon: {
      uid: `${id}-summon-${deck.summonCardId}`,
      cardId: deck.summonCardId,
      rested: false,
    },
    exPile: [],
    summonsUsedThisTurn: 0,
    leaderUsedThisTurn: false,
    mulliganDone: false,
    chakraLockedUntilTurn: 0,
  };
  return { player, seed: shuffled.seed };
}

export interface GameConfig {
  readonly decks?: { readonly p1?: DeckList; readonly p2?: DeckList };
  readonly leaders?: { readonly p1?: string; readonly p2?: string };
  readonly firstPlayer?: PlayerId;
  readonly seed?: number;
  readonly names?: { readonly p1?: string; readonly p2?: string };
}

export const DEFAULT_SEED = 0x1354c15;

/**
 * Build a fresh game. Shuffles both decks (seeded), draws opening hands,
 * gives the 2nd player a mulligan window (or starts turn 1 immediately).
 */
export function createInitialState(config: GameConfig = {}): GameState {
  return createState(config, createPlayerInstances);
}

/**
 * Build a local practice game from a runtime-safe deck. Matchmaking and the
 * server adapter continue to call strict `createInitialState`.
 */
export function createPracticeState(config: GameConfig = {}): GameState {
  return createState(config, createPracticePlayerInstances);
}

function createState(
  config: GameConfig,
  createPlayer: (id: PlayerId, name: string, deck: DeckList, seed: number) => PlayerSetup,
): GameState {
  let seed = config.seed ?? DEFAULT_SEED;
  const matchupRoll = random(seed);
  seed = matchupRoll.seed;
  const matchup = defaultPreviewMatchup(matchupRoll.value < 0.5);

  const deckP1 =
    config.decks?.p1 ?? (config.leaders?.p1 ? buildDeck(config.leaders.p1) : matchup.p1);
  const deckP2 =
    config.decks?.p2 ?? (config.leaders?.p2 ? buildDeck(config.leaders.p2) : matchup.p2);

  const p1 = createPlayer("p1", config.names?.p1 ?? "P1", deckP1, seed);
  seed = p1.seed;
  const p2 = createPlayer("p2", config.names?.p2 ?? "P2", deckP2, seed);
  seed = p2.seed;

  const firstRoll = random(seed);
  seed = firstRoll.seed;
  const activePlayer = config.firstPlayer ?? (firstRoll.value < 0.5 ? "p1" : "p2");

  const state: GameState = {
    rulesProfile: NARUTO_PREVIEW_RULES_PROFILE,
    turn: 1,
    activePlayer,
    phase: "refresh",
    step: "normal",
    priority: null,
    pendingAttack: null,
    pendingChoice: null,
    chain: [],
    resolvingSupport: null,
    consecutivePasses: 0,
    awaitingMulligan: PROVISIONAL_RULES.mulliganForSecondPlayer
      ? activePlayer === "p1"
        ? "p2"
        : "p1"
      : null,
    winner: null,
    seed,
    log: [],
    players: { p1: p1.player, p2: p2.player },
  };
  pushLog(state, "system", "log.gameStart");
  // Opening hands are mandatory draws, so use the shared deck-out-aware path
  // even though strict 50-card setup makes deck-out unreachable here.
  drawCards(state, "p1", PROVISIONAL_RULES.openingHand);
  if (!state.winner) drawCards(state, "p2", PROVISIONAL_RULES.openingHand);
  if (!state.awaitingMulligan && !state.winner) startTurn(state);
  return state;
}
