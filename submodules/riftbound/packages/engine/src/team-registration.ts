import { inspectPresentedPiles, type OpeningPresentation } from "./deck-check.ts";
import type { EventLevel } from "./event-eligibility.ts";
import type { StandardSet } from "./standard-sets.ts";
import { matchesControllerRelation } from "./controller-relation.ts";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { RiftboundBanList, UnitFilter } from "@tcg/riftbound-types";
import { battlefieldScoreAward, battlefieldVictoryScore } from "./battlefield-scoring.ts";
import {
  dealOpeningHand,
  openingRuneDeck,
  exchangeOpeningCards,
  multiplayerTurnResources,
  spendReadyRuneEnergy,
  payMultiplayerUnitPower,
  recycleRunePower,
  type RuneSlot,
  attemptMultiplayerDraw,
} from "./multiplayer-opening.ts";
import { multiplayerCombatDefeats } from "./multiplayer-combat.ts";
import { random } from "./random.ts";
import { deckIssues, sideboardExchangeIssue } from "./setup.ts";
import type { DeckList } from "./types.ts";

// Tournament rule 603.7. The two teams register A and B seats.
const turnOrder = ["team1A", "team2A", "team1B", "team2B"] as const;
export type TeamSeat = (typeof turnOrder)[number];
export type TeamId = "team1" | "team2";
export interface TeamMatchRegistration {
  choosingTeam: TeamId;
  rng: number;
  fields: Record<TeamSeat, readonly string[]>;
}

/** Validate all four constructed decks before any player removes their battlefields. */
export function registerTeamMatch(
  decks: Record<TeamSeat, DeckList>,
  seed: number,
  banList?: RiftboundBanList,
  standardSets?: readonly StandardSet[],
): TeamMatchRegistration {
  for (const seat of turnOrder) {
    const issues = deckIssues(decks[seat], true, "2v2", banList, standardSets);
    if (issues.length) throw new Error(`${seat}: ${issues.join("; ")}`);
  }
  for (const team of ["team1", "team2"] as const) {
    const first = decks[`${team}A`],
      second = decks[`${team}B`];
    if (getGameplayCard(first.legend).name === getGameplayCard(second.legend).name)
      throw new Error(`${team}: teammates must use different Champion Legends`);
    const names = new Set(first.battlefields.map((id) => getGameplayCard(id).name));
    for (const id of second.battlefields) {
      const name = getGameplayCard(id).name;
      if (names.has(name)) throw new Error(`${team}: both teammates registered ${name}`);
    }
  }
  const state = { rng: seed >>> 0 || 0x9e3779b9 };
  const choosingTeam = random(state) < 0.5 ? "team1" : "team2";
  return {
    choosingTeam,
    rng: state.rng,
    fields: {
      team1A: [...decks.team1A.battlefields],
      team1B: [...decks.team1B.battlefields],
      team2A: [...decks.team2A.battlefields],
      team2B: [...decks.team2B.battlefields],
    },
  };
}

/** Opening game of constructed Magma Chamber, Core Rules 491.4–491.5. */
export function prepareTeamBattlefields(
  registration: TeamMatchRegistration & Partial<Pick<TeamSeries, "games">>,
  actor: TeamId,
  first: TeamSeat,
) {
  if (actor !== registration.choosingTeam)
    throw new Error("Only the selected team may choose the first player");
  return selectBattlefields(registration, first, registration.games);
}

function selectBattlefields(
  registration: Pick<TeamMatchRegistration, "fields" | "rng">,
  first: TeamSeat,
  games: TeamSeries["games"] = [],
) {
  const index = turnOrder.indexOf(first);
  if (index < 0) throw new Error("Unknown starting seat");
  const seats = [...turnOrder.slice(index), ...turnOrder.slice(0, index)];
  const state = { rng: registration.rng };
  const battlefields = seats.slice(1).map((owner) => {
    const barred = new Set(
      games.flatMap(({ result }) =>
        result.type === "gameLoss"
          ? result.revealed
              .filter((field) => field.owner === owner)
              .map((field) => getGameplayCard(field.cardId).name)
          : [],
      ),
    );
    const pool = registration.fields[owner].filter((id) => !barred.has(getGameplayCard(id).name));
    if (!pool.length) throw Error(`No eligible battlefield remains for ${owner}`);
    return { owner, cardId: pool[Math.floor(random(state) * pool.length)] };
  });
  return { firstPlayer: first, turnOrder: seats, battlefields, rng: state.rng };
}

type TeamGameResult =
  | { type: "concede" | "win" | "loss"; player: TeamSeat; winner: TeamId }
  | {
      type: "gameLoss";
      player: TeamSeat;
      winner: TeamId;
      revealed: readonly { owner: TeamSeat; cardId: string }[];
    }
  | { type: "draw" };

type TeamDecks = Record<TeamSeat, readonly string[]>;

interface TeamSeries {
  teamMessages?: readonly { sender: TeamSeat; recipient: TeamSeat; text: string }[];
  preparation?: {
    decks: Record<TeamSeat, DeckList>;
    banList?: RiftboundBanList;
    standardSets?: readonly StandardSet[];
  };
  awaitingRoundStart?: boolean;
  physicalOpening?: { level: EventLevel; sideboardSeats: TeamSeat[] };
  legends?: Record<TeamSeat, string>;
  chosenChampions?: Record<TeamSeat, string>;
  mainDecks: TeamDecks;
  runeDecks: TeamDecks;
  fields: TeamMatchRegistration["fields"];
  rng: number;
  bestOf: 1 | 3 | 5;
  games: readonly { firstPlayer?: TeamSeat; result: TeamGameResult }[];
}

interface TeamFieldScore {
  field: TeamSeat;
  player: TeamSeat;
  method: "hold" | "conquer";
  award: "point" | "draw";
}

export type TeamLocation = `base:${TeamSeat}` | `field:${TeamSeat}`;
interface TeamUnit {
  id: number;
  cardId: string;
  owner: TeamSeat;
  controller: TeamSeat;
  location: TeamLocation;
  ready: boolean;
}

type TeamChainItem =
  | { type: "tideturner"; controller: TeamSeat; source: number }
  | { type: "syren"; controller: TeamSeat; target: number }
  | { type: "unforgiven"; controller: TeamSeat; target: number; destination: TeamLocation }
  | { type: "retreat"; controller: TeamSeat; cardId: string; target: number }
  | { type: "flash"; controller: TeamSeat; cardId: string; targets: number[] };
interface TeamResponseWindow {
  items: TeamChainItem[];
  priority: TeamSeat;
  passes: number;
}
interface TeamScoring {
  championPlayed?: Partial<Record<TeamSeat, boolean>>;
  /** Most recently shown hand cards by viewer and owner, captured at the time of showing. */
  shownHands?: Partial<Record<TeamSeat, Partial<Record<TeamSeat, string[]>>>>;
  showdown?: {
    field: TeamSeat;
    contender: TeamSeat;
    defender?: TeamSeat;
    focus: TeamSeat;
    passes: number;
  };
  combatDamage?: {
    field: TeamSeat;
    attacker: TeamSeat;
    defender: TeamSeat;
    attackerDefeats?: number[];
    recall?: { cost: number; deaths: number[]; pending: number[] };
  };
  /** A single spell or activation offered by the turn player under Core 491.8.a. */
  invited?: TeamSeat;
  hidden?: { cardId: string; controller: TeamSeat; field: TeamSeat; turn: number }[];
  vacatedFields?: TeamSeat[];
  gear?: { cardId: string; controller: TeamSeat; ready: boolean }[];
  exhaustedLegends?: Partial<Record<TeamSeat, boolean>>;
  response?: TeamResponseWindow;
  units?: TeamUnit[];
  lastUnitId?: number;
  pendingTideturners?: { source: number; controller: TeamSeat; target?: number }[];
  lastMovement?: { unit: number; type: "moved" | "recalled"; from: TeamLocation; to: TeamLocation };
  runes: Record<TeamSeat, { deck: string[]; ready: string[]; exhausted?: string[] }>;
  cards: Record<TeamSeat, { deck: string[]; hand: string[]; trash: string[] }>;
  burnout?: { player: TeamSeat; consecutive: number };
  points: Record<TeamId, number>;
  turnPlayer: TeamSeat;
  turns: Record<TeamSeat, number>;
  // Each contributing seat owns exactly one field. Opponents can contribute identical printings.
  control: Partial<Record<TeamSeat, TeamSeat>>;
  startingControl: Partial<Record<TeamSeat, TeamSeat>>;
  scores: TeamFieldScore[];
}

function openTeamGame(
  series: TeamSeries,
  opening: ReturnType<typeof selectBattlefields>,
): TeamMatchState {
  if (series.physicalOpening) return { ...series, phase: "presentDecks", opening };
  return dealTeamGame(series, opening);
}

/** Before opening hands, a judge verifies each physical shuffle against 406.1.f. */
export function confirmTeamPresentations(
  state: TeamMatchState,
  observations: readonly OpeningPresentation<TeamSeat>[],
): TeamMatchState {
  if (state.phase !== "presentDecks" || !state.physicalOpening)
    throw Error("No team opening presentation is pending");
  const owners = new Set<TeamSeat>();
  const shufflers = new Set<TeamSeat>();
  for (const observation of observations) {
    const owner = observation.player;
    const opponent = observation.main.presentedTo;
    if (owners.has(owner) || seatTeam(owner) === seatTeam(opponent))
      throw Error("Present each seat's decks to an opposing player");
    owners.add(owner);
    const issue = inspectPresentedPiles(
      observation,
      opponent,
      state.physicalOpening.sideboardSeats.includes(owner),
      state.physicalOpening.level === "professional",
    );
    if (issue) throw Error(issue);
    if (
      observation.main.finalShuffle !== "declined" ||
      observation.runes.finalShuffle !== "declined"
    ) {
      if (shufflers.has(opponent))
        throw Error("Each seat may shuffle the decks of only one opponent");
      shufflers.add(opponent);
    }
  }
  if (owners.size !== turnOrder.length)
    throw Error("Verify all four team presentations before dealing");
  const { opening, phase: _phase, ...series } = state;
  return dealTeamGame(series, opening);
}

function dealTeamGame(
  series: TeamSeries,
  opening: ReturnType<typeof selectBattlefields>,
): MulliganTeamMatch {
  const randomState = { rng: opening.rng };
  const turns = { team1A: 0, team1B: 0, team2A: 0, team2B: 0 };
  const cards = {
    team1A: dealOpeningHand(randomState, series.mainDecks.team1A),
    team2A: dealOpeningHand(randomState, series.mainDecks.team2A),
    team1B: dealOpeningHand(randomState, series.mainDecks.team1B),
    team2B: dealOpeningHand(randomState, series.mainDecks.team2B),
  };
  const runes = {
    team1A: openingRuneDeck(randomState, series.runeDecks.team1A),
    team2A: openingRuneDeck(randomState, series.runeDecks.team2A),
    team1B: openingRuneDeck(randomState, series.runeDecks.team1B),
    team2B: openingRuneDeck(randomState, series.runeDecks.team2B),
  };
  return {
    ...series,
    ...opening,
    phase: "mulligan",
    mulliganSeat: opening.firstPlayer,
    rng: randomState.rng,
    scoring: {
      runes,
      cards,
      points: { team1: 0, team2: 0 },
      turnPlayer: opening.firstPlayer,
      turns,
      control: {},
      startingControl: {},
      scores: [],
    },
  };
}

type TeamGame = TeamSeries & ReturnType<typeof selectBattlefields> & { scoring: TeamScoring };
type PlayingTeamMatch = TeamGame & { phase: "playing" };
type MulliganTeamMatch = TeamGame & { phase: "mulligan"; mulliganSeat: TeamSeat };
export type TeamMatchState =
  | (TeamSeries & { phase: "presentDecks"; opening: ReturnType<typeof selectBattlefields> })
  | (TeamSeries & { phase: "sideboarding"; confirmed: readonly TeamSeat[]; choosingTeam: TeamId })
  | (TeamSeries & { phase: "chooseFirst"; choosingTeam: TeamId })
  | (TeamGame & { phase: "waitForRound" })
  | MulliganTeamMatch
  | PlayingTeamMatch
  | (TeamSeries & { phase: "finished"; winner: TeamId });

const teamOfSeat: Record<TeamSeat, TeamId> = {
  team1A: "team1",
  team1B: "team1",
  team2A: "team2",
  team2B: "team2",
};

function seatTeam(seat: TeamSeat): TeamId {
  if (!turnOrder.includes(seat)) throw new Error("Unknown team seat");
  return teamOfSeat[seat];
}

/** 501.5 and 703.9: teammates may discuss strategy independently of priority. */
export function communicateInTeamMatch(
  state: TeamMatchState,
  sender: TeamSeat,
  recipient: TeamSeat,
  text: string,
): TeamMatchState {
  if (state.phase === "finished") throw Error("The team match has finished");
  if (seatTeam(sender) !== seatTeam(recipient) || sender === recipient)
    throw Error("Choose your teammate");
  if (!text.trim()) throw Error("Provide a message");
  return { ...state, teamMessages: [...(state.teamMessages ?? []), { sender, recipient, text }] };
}

export function projectTeamMessages(state: TeamMatchState, viewer?: TeamSeat) {
  if (viewer === undefined) return [];
  seatTeam(viewer);
  return (state.teamMessages ?? [])
    .filter((message) => message.sender === viewer || message.recipient === viewer)
    .map((message) => ({ ...message }));
}

/** Tournament 502.12. Showing one's hand is a communication, independent of turn or priority. */
export function showTeamHand(
  state: TeamMatchState,
  owner: TeamSeat,
  recipients: readonly TeamSeat[],
  slots?: readonly number[],
): TeamMatchState {
  if (!("scoring" in state)) throw new Error("No active team hand");
  seatTeam(owner);
  if (
    !recipients.length ||
    new Set(recipients).size !== recipients.length ||
    recipients.some((seat) => seat === owner || !turnOrder.includes(seat))
  )
    throw new Error("Choose distinct other players");
  const hand = state.scoring.cards[owner].hand;
  if (
    slots &&
    (!slots.length ||
      new Set(slots).size !== slots.length ||
      slots.some((slot) => !Number.isInteger(slot) || slot < 0 || slot >= hand.length))
  )
    throw new Error("Choose distinct slots in your own hand");
  const cards = slots ? slots.map((slot) => hand[slot]) : [...hand];
  const shownHands = { ...state.scoring.shownHands };
  for (const seat of recipients) shownHands[seat] = { ...shownHands[seat], [owner]: cards };
  return { ...state, scoring: { ...state.scoring, shownHands } };
}

/** A viewer may inspect their own hand and the last cards each other seat expressly showed them. */
export function projectTeamHands(state: TeamMatchState, viewer?: TeamSeat) {
  if (viewer !== undefined) seatTeam(viewer);
  if (!("scoring" in state)) return [];
  return state.turnOrder.map((owner) => {
    const hand = state.scoring.cards[owner].hand;
    const shown = viewer && state.scoring.shownHands?.[viewer]?.[owner];
    return {
      owner,
      count: hand.length,
      ...(viewer === owner && { hand: [...hand] }),
      ...(shown && { lastShown: [...shown] }),
    };
  });
}

/** Controller restriction on a board object or finalized chain item in Magma Chamber. */
export function matchesTeamControllerRelation(
  player: TeamSeat,
  controller: TeamSeat,
  relation: UnitFilter["relation"],
): boolean {
  const sameTeam = seatTeam(player) === seatTeam(controller);
  return matchesControllerRelation(relation, player === controller, sameTeam);
}

function otherTeam(team: TeamId): TeamId {
  return team === "team1" ? "team2" : "team1";
}

/** Core 491 defaults to a single win. A tournament may specify a longer series (404). */
export function createTeamMatch(
  decks: Record<TeamSeat, DeckList>,
  seed: number,
  bestOf: 1 | 3 | 5 = 1,
  banList?: RiftboundBanList,
  standardSets?: readonly StandardSet[],
  openingOptions?: EventLevel | { physicalOpeningLevel?: EventLevel; awaitingRoundStart?: boolean },
): TeamMatchState {
  const physicalOpeningLevel =
    typeof openingOptions === "string" ? openingOptions : openingOptions?.physicalOpeningLevel;
  if (![1, 3, 5].includes(bestOf)) throw new Error("Unsupported match length");
  return {
    ...registerTeamMatch(decks, seed, banList, standardSets),
    ...(typeof openingOptions === "object" &&
      openingOptions?.awaitingRoundStart && { awaitingRoundStart: true }),
    ...(physicalOpeningLevel && {
      physicalOpening: {
        level: physicalOpeningLevel,
        sideboardSeats: turnOrder.filter((seat) => decks[seat].sideboard?.length),
      },
    }),
    ...(turnOrder.some(
      (seat) =>
        decks[seat].sideboard?.length ||
        decks[seat].main.some((id) => getGameplayCard(id).champion),
    ) && {
      preparation: {
        decks: structuredClone(decks),
        banList,
        standardSets: standardSets && [...standardSets],
      },
    }),
    bestOf,
    games: [],
    chosenChampions: {
      team1A: decks.team1A.champion,
      team2A: decks.team2A.champion,
      team1B: decks.team1B.champion,
      team2B: decks.team2B.champion,
    },
    legends: {
      team1A: decks.team1A.legend,
      team2A: decks.team2A.legend,
      team1B: decks.team1B.legend,
      team2B: decks.team2B.legend,
    },
    phase: "chooseFirst",
    runeDecks: {
      team1A: [...decks.team1A.runes],
      team2A: [...decks.team2A.runes],
      team1B: [...decks.team1B.runes],
      team2B: [...decks.team2B.runes],
    },
    mainDecks: {
      team1A: [...decks.team1A.main],
      team2A: [...decks.team2A.main],
      team1B: [...decks.team1B.main],
      team2B: [...decks.team2B.main],
    },
  };
}

export function chooseTeamStartingSeat(
  state: TeamMatchState,
  player: TeamSeat,
  first: TeamSeat,
): TeamMatchState {
  if (state.phase !== "chooseFirst") throw new Error("No starting seat decision is pending");
  const opening = prepareTeamBattlefields(state, seatTeam(player), first);
  return openTeamGame(
    {
      ...(state.teamMessages && { teamMessages: state.teamMessages }),
      ...(state.preparation && { preparation: state.preparation }),
      ...(state.awaitingRoundStart && { awaitingRoundStart: true }),
      ...(state.physicalOpening && { physicalOpening: state.physicalOpening }),
      legends: state.legends,
      chosenChampions: state.chosenChampions,
      runeDecks: state.runeDecks,
      mainDecks: state.mainDecks,
      fields: state.fields,
      bestOf: state.bestOf,
      rng: state.rng,
      games: state.games,
    },
    opening,
  );
}

/** Each seat may keep its deck or commit one legal post-game configuration. */
export function confirmTeamSideboard(
  state: TeamMatchState,
  player: TeamSeat,
  exchange?: Pick<DeckList, "main" | "champion" | "sideboard">,
): TeamMatchState {
  seatTeam(player);
  if (state.phase !== "sideboarding" || !state.preparation || state.confirmed.includes(player))
    throw Error("No pending sideboard choice for this seat");
  const { confirmed, preparation, ...series } = state;
  let next = { ...series, preparation };
  if (exchange) {
    const deck = preparation.decks[player];
    const updated = {
      ...deck,
      champion: exchange.champion,
      main: [...exchange.main],
      sideboard: [...(exchange.sideboard ?? [])],
    };
    const issue = sideboardExchangeIssue(deck, updated);
    if (issue) throw Error(issue);
    const issues = deckIssues(updated, true, "2v2", preparation.banList, preparation.standardSets);
    if (issues.length) throw Error(issues.join("; "));
    next = {
      ...next,
      preparation: { ...preparation, decks: { ...preparation.decks, [player]: updated } },
      ...(state.chosenChampions && {
        chosenChampions: { ...state.chosenChampions, [player]: updated.champion },
      }),
      mainDecks: { ...state.mainDecks, [player]: updated.main },
    };
  }
  const ready = [...confirmed, player];
  return ready.length === turnOrder.length
    ? { ...next, phase: "chooseFirst" }
    : { ...next, confirmed: ready };
}

function finishTeamGame(state: TeamMatchState, result: TeamGameResult): TeamMatchState {
  if (state.phase === "finished" || (result.type !== "gameLoss" && !("scoring" in state)))
    throw new Error("No team game in progress");
  const first =
    state.phase === "chooseFirst" || state.phase === "sideboarding"
      ? undefined
      : state.phase === "presentDecks"
        ? state.opening.firstPlayer
        : state.firstPlayer;
  const games = [...state.games, { ...(first && { firstPlayer: first }), result }];
  const series: TeamSeries = {
    ...(state.teamMessages && { teamMessages: state.teamMessages }),
    ...(state.preparation && { preparation: state.preparation }),
    ...(state.awaitingRoundStart && { awaitingRoundStart: true }),
    ...(state.physicalOpening && { physicalOpening: state.physicalOpening }),
    legends: state.legends,
    chosenChampions: state.chosenChampions,
    runeDecks: state.runeDecks,
    mainDecks: state.mainDecks,
    fields: state.fields,
    rng: state.phase === "presentDecks" ? state.opening.rng : state.rng,
    bestOf: state.bestOf,
    games,
  };
  if (result.type === "draw") {
    if (!("scoring" in state)) throw Error("No team game in progress");
    // 603.7.c.1: keep the previous order without granting a new choice or a win.
    return openTeamGame(series, {
      firstPlayer: state.firstPlayer,
      turnOrder: [...state.turnOrder],
      battlefields: state.battlefields.map((field) => ({ ...field })),
      rng: series.rng,
    });
  }
  const victories = games.filter(
    ({ result: game }) => game.type !== "draw" && game.winner === result.winner,
  );
  if (victories.length >= (state.bestOf + 1) / 2)
    return { ...series, phase: "finished", winner: result.winner };
  const choosingTeam = otherTeam(result.winner);
  const skippedFirst = result.type === "gameLoss" && games.length === 1 && !("scoring" in state);
  if (series.preparation && !skippedFirst)
    return { ...series, phase: "sideboarding", choosingTeam, confirmed: [] };
  return { ...series, phase: "chooseFirst", choosingTeam };
}

/** A seat may concede its own game at any time during play (491.6.a.1). */
export function concedeTeamGame(state: TeamMatchState, player: TeamSeat): TeamMatchState {
  return finishTeamGame(state, { type: "concede", player, winner: otherTeam(seatTeam(player)) });
}

/** Trusted game outcomes; players cannot declare another seat's loss through concession. */
export function adjudicateTeamGame(
  state: TeamMatchState,
  outcome: { type: "win" | "loss" | "gameLoss"; player: TeamSeat } | { type: "draw" },
): TeamMatchState {
  if (outcome.type === "draw") return finishTeamGame(state, outcome);
  const team = seatTeam(outcome.player);
  if (outcome.type === "gameLoss") {
    const revealed =
      state.phase === "presentDecks"
        ? state.opening.battlefields
        : "battlefields" in state
          ? state.battlefields
          : [];
    return finishTeamGame(state, {
      type: "gameLoss",
      player: outcome.player,
      winner: otherTeam(team),
      revealed: revealed.map((field) => ({ ...field })),
    });
  }
  return finishTeamGame(state, {
    type: outcome.type,
    player: outcome.player,
    winner: outcome.type === "win" ? team : otherTeam(team),
  });
}

/** Rules 470–473, 491.8. Called with resolved battlefield control changes. */
function scoreTeamField(
  state: PlayingTeamMatch,
  player: TeamSeat,
  field: TeamSeat,
  method: TeamFieldScore["method"],
): TeamMatchState {
  const team = seatTeam(player);
  const { scoring } = state;
  if (scoring.scores.some((score) => score.field === field && seatTeam(score.player) === team))
    return state;
  const activeTeam = team === seatTeam(scoring.turnPlayer);
  const heldByPartnerOf = (seat: TeamSeat, owner: TeamSeat) => {
    const controller = scoring.startingControl[owner];
    return (
      controller !== undefined && controller !== seat && seatTeam(controller) === seatTeam(seat)
    );
  };
  if (activeTeam && heldByPartnerOf(scoring.turnPlayer, field)) return state;
  const card = state.battlefields.find((candidate) => candidate.owner === field)!;
  if (
    getGameplayCard(card.cardId).behavior?.passive === "thirdTurnScoring" &&
    scoring.turns[player] < 3
  )
    return state;
  const required = teamVictoryScore(state);
  const all = state.battlefields.every(
    ({ owner }) =>
      owner === field ||
      (activeTeam && heldByPartnerOf(player, owner)) ||
      scoring.scores.some((score) => score.field === owner && score.player === player),
  );
  const award = battlefieldScoreAward(method, scoring.points[team], required, all);
  const points = { ...scoring.points };
  if (award === "point") points[team]++;
  const updated = {
    ...state,
    scoring: { ...scoring, points, scores: [...scoring.scores, { field, player, award, method }] },
  };
  if (award === "draw") return drawTeamCard(updated, player);
  if (points[team] >= required && points[team] > points[otherTeam(team)])
    return finishTeamGame(updated, { type: "win", player, winner: team });
  return updated;
}

function discardUncontrolledHidden(state: PlayingTeamMatch): PlayingTeamMatch {
  const hidden = state.scoring.hidden ?? [];
  const lost = hidden.filter((card) => state.scoring.control[card.field] !== card.controller);
  if (!lost.length) return state;
  const cards = { ...state.scoring.cards };
  for (const card of lost) {
    const zones = cards[card.controller];
    cards[card.controller] = { ...zones, trash: [...zones.trash, card.cardId] };
  }
  return {
    ...state,
    scoring: { ...state.scoring, cards, hidden: hidden.filter((card) => !lost.includes(card)) },
  };
}

export function resolveTeamBattlefieldControl(
  state: TeamMatchState,
  field: TeamSeat,
  controller: TeamSeat | null,
): TeamMatchState {
  if (state.phase !== "playing") throw new Error("No team game in progress");
  if (state.scoring.burnout) throw new Error("Resolve the pending burnout");
  if (!state.battlefields.some((candidate) => candidate.owner === field))
    throw new Error("Unknown battlefield");
  if (controller !== null) seatTeam(controller);
  if ((state.scoring.control[field] ?? null) === controller) return state;
  const control = { ...state.scoring.control };
  if (controller === null) delete control[field];
  else control[field] = controller;
  const updated = discardUncontrolledHidden({ ...state, scoring: { ...state.scoring, control } });
  return controller === null ? updated : scoreTeamField(updated, controller, field, "conquer");
}

/** Core 315.1: awaken the turn player's eligible objects before resolving holds. */
function awakenTeamObjects(scoring: TeamScoring, player: TeamSeat): TeamScoring {
  const pool = scoring.runes[player];
  const preventUnitAwaken = scoring.units?.some(
    (unit) => getGameplayCard(unit.cardId).behavior?.preventUnitAwaken,
  );
  return {
    ...scoring,
    runes: {
      ...scoring.runes,
      [player]: { ...pool, ready: [...pool.ready, ...(pool.exhausted ?? [])], exhausted: [] },
    },
    units: preventUnitAwaken
      ? scoring.units
      : scoring.units?.map((unit) =>
          unit.controller === player &&
          !unit.ready &&
          !getGameplayCard(unit.cardId).behavior?.cannotReady
            ? { ...unit, ready: true }
            : unit,
        ),
    gear: scoring.gear?.map((gear) =>
      gear.controller === player ? { ...gear, ready: true } : gear,
    ),
    exhaustedLegends: { ...scoring.exhaustedLegends, [player]: false },
  };
}

/** Resolve the next turn’s holds, then channel and draw if the game continues. */
export function beginNextTeamScoringStep(state: TeamMatchState): TeamMatchState {
  if (state.phase !== "playing") throw new Error("No team game in progress");
  if (state.scoring.burnout) throw new Error("Resolve the pending burnout");
  if (state.scoring.pendingTideturners?.length || state.scoring.response)
    throw new Error("Finish the team chain before ending the turn");
  if (state.scoring.showdown || state.scoring.combatDamage)
    throw new Error("Finish the team showdown or combat");
  const player =
    state.turnOrder[
      (state.turnOrder.indexOf(state.scoring.turnPlayer) + 1) % state.turnOrder.length
    ];
  let next: TeamMatchState = {
    ...state,
    scoring: {
      ...awakenTeamObjects(state.scoring, player),
      invited: undefined,
      turnPlayer: player,
      startingControl: { ...state.scoring.control },
      scores: [],
      turns: { ...state.scoring.turns, [player]: state.scoring.turns[player] + 1 },
    },
  };
  for (const field of state.battlefields) {
    if (next.phase !== "playing") break;
    if (next.scoring.control[field.owner] === player)
      next = scoreTeamField(next, player, field.owner, "hold");
  }
  return next.phase === "playing" ? channelAndDraw(next) : next;
}

function teamVictoryScore(state: PlayingTeamMatch): number {
  return battlefieldVictoryScore(11, state.battlefields);
}

function drawTeamCard(
  state: PlayingTeamMatch,
  player: TeamSeat,
  consecutive = 0,
): PlayingTeamMatch {
  const zones = state.scoring.cards[player];
  const rng = { rng: state.rng };
  const draw = attemptMultiplayerDraw(rng, zones);
  const cards = { ...state.scoring.cards, [player]: draw.zones };
  return {
    ...state,
    rng: rng.rng,
    scoring: {
      ...state.scoring,
      cards,
      burnout: draw.burnout ? { player, consecutive: consecutive + 1 } : undefined,
    },
  };
}

/** 432.2–432.3: deal the outstanding draw after recycling and the player's choice of opponent. */
export function chooseTeamBurnoutOpponent(
  state: TeamMatchState,
  player: TeamSeat,
  opponent: TeamSeat,
): TeamMatchState {
  if (state.phase !== "playing" || state.scoring.burnout?.player !== player)
    throw new Error("No burnout choice for that seat");
  const team = seatTeam(opponent);
  if (team === seatTeam(player)) throw new Error("Choose an opponent");
  const points = { ...state.scoring.points, [team]: state.scoring.points[team] + 1 };
  const updated = { ...state, scoring: { ...state.scoring, points } };
  const consecutive = state.scoring.burnout.consecutive;
  const wins = points[team] >= teamVictoryScore(state) && points[team] > points[otherTeam(team)];
  if (wins && consecutive > 1)
    return finishTeamGame(updated, { type: "win", player: opponent, winner: team });
  const next = drawTeamCard(updated, player, consecutive);
  return wins && !next.scoring.burnout
    ? finishTeamGame(next, { type: "win", player: opponent, winner: team })
    : next;
}

/** Read the shared total when a card checks a particular player's points (491.8.d). */
export function teamPointsForPlayer(state: TeamMatchState, player: TeamSeat): number {
  if (state.phase !== "playing") throw new Error("No team game in progress");
  return state.scoring.points[seatTeam(player)];
}

/** A resolved gain or loss from a card effect; Conquer uses the separate final-point rule. */
export function resolveTeamPointChange(
  state: TeamMatchState,
  player: TeamSeat,
  amount: number,
): TeamMatchState {
  if (state.phase !== "playing") throw new Error("No team game in progress");
  if (state.scoring.burnout) throw new Error("Resolve the pending burnout");
  if (!Number.isSafeInteger(amount)) throw new Error("Invalid point change");
  const team = seatTeam(player);
  const points = {
    ...state.scoring.points,
    [team]: Math.max(0, state.scoring.points[team] + amount),
  };
  const updated = { ...state, scoring: { ...state.scoring, points } };
  const opponent = otherTeam(team);
  if (points[team] >= teamVictoryScore(state) && points[team] > points[opponent])
    return finishTeamGame(updated, { type: "win", player, winner: team });
  if (points[opponent] >= teamVictoryScore(state) && points[opponent] > points[team])
    return finishTeamGame(updated, { type: "loss", player, winner: opponent });
  return updated;
}

/** 117: hand slots disambiguate physical copies of the same printing. */
export function mulliganTeamHand(
  state: TeamMatchState,
  player: TeamSeat,
  slots: readonly number[],
): TeamMatchState {
  if (state.phase !== "mulligan" || state.mulliganSeat !== player)
    throw new Error("Not this seat's mulligan");
  const zones = state.scoring.cards[player];
  const rng = { rng: state.rng };
  const cards = { ...state.scoring.cards, [player]: exchangeOpeningCards(rng, zones, slots) };
  const scoring = { ...state.scoring, cards };
  const nextSeat = state.turnOrder[state.turnOrder.indexOf(player) + 1];
  if (nextSeat) return { ...state, rng: rng.rng, scoring, mulliganSeat: nextSeat };
  const { mulliganSeat, ...game } = state;
  const prepared = { ...game, rng: rng.rng, scoring, phase: "waitForRound" as const };
  return prepared.awaitingRoundStart ? prepared : startPreparedTeamGame(prepared);
}

function startPreparedTeamGame(state: TeamGame): PlayingTeamMatch {
  return channelAndDraw({
    ...state,
    phase: "playing",
    scoring: {
      ...awakenTeamObjects(state.scoring, state.firstPlayer),
      turns: { ...state.scoring.turns, [state.firstPlayer]: 1 },
    },
  });
}

/** Trusted tournament clock announcement (406.1.g). Setup may still be in progress. */
export function startTeamRoundClock(state: TeamMatchState): TeamMatchState {
  if (!state.awaitingRoundStart || state.phase === "finished")
    throw Error("No pending team round start");
  const next = { ...state };
  delete next.awaitingRoundStart;
  return next.phase === "waitForRound" ? startPreparedTeamGame(next) : next;
}

function channelAndDraw(state: PlayingTeamMatch): PlayingTeamMatch {
  const player = state.scoring.turnPlayer;
  const firstTurn = state.scoring.turns[player] === 1;
  const pool = state.scoring.runes[player];
  const resources = multiplayerTurnResources(
    pool,
    firstTurn,
    player === state.firstPlayer,
    player === state.turnOrder.at(-1),
  );
  const runes = { ...state.scoring.runes, [player]: resources.runes };
  const updated = {
    ...state,
    scoring: {
      ...state.scoring,
      runes,
    },
  };
  return resources.draw ? drawTeamCard(updated, player) : updated;
}

export function playTeamChosenChampion(
  state: TeamMatchState,
  seat: TeamSeat,
  energy: readonly number[],
  power: readonly RuneSlot[],
  field?: TeamSeat,
): PlayingTeamMatch {
  if (
    state.phase !== "playing" ||
    state.scoring.turnPlayer !== seat ||
    state.scoring.burnout ||
    state.scoring.showdown ||
    state.scoring.combatDamage ||
    teamResponse(state) ||
    state.scoring.pendingTideturners?.length
  )
    throw new Error("Play the champion on your open turn");
  if (state.scoring.championPlayed?.[seat]) throw new Error("The champion zone is empty");
  const cardId = state.preparation?.decks[seat].champion ?? state.chosenChampions?.[seat];
  if (cardId !== "ogs-007-024") throw new Error("Unsupported team chosen champion");
  if (field !== undefined && state.scoring.control[field] !== seat)
    throw new Error("Choose your base or a battlefield you control");
  if (field !== undefined) {
    const destination = state.battlefields.find((f) => f.owner === field);
    if (
      !destination ||
      getGameplayCard(destination.cardId).behavior?.passive === "forbidUnitPlaysHere" ||
      state.scoring.units?.some(
        (u) =>
          seatTeam(u.controller) !== seatTeam(seat) &&
          u.location.startsWith("field:") &&
          getGameplayCard(u.cardId).behavior?.passive === "warden",
      )
    )
      throw new Error("Units cannot be played at this battlefield");
  }
  const paid = spendReadyRuneEnergy(
    state.scoring.runes[seat],
    energy,
    getGameplayCard(cardId).cost.energy,
  );
  const runes = payMultiplayerUnitPower(paid, power, cardId);
  return enterTeamUnit(
    {
      ...state,
      scoring: {
        ...state.scoring,
        championPlayed: { ...state.scoring.championPlayed, [seat]: true },
        runes: { ...state.scoring.runes, [seat]: runes },
      },
    },
    cardId,
    seat,
    seat,
    field === undefined ? `base:${seat}` : `field:${field}`,
    false,
  );
}

/** Trusted resolution of a unit entering play from a hand. Hand slots distinguish physical copies. */
export function resolveTeamUnitFromHand(
  state: TeamMatchState,
  owner: TeamSeat,
  slot: number,
  controller: TeamSeat,
  ready: boolean,
): PlayingTeamMatch {
  if (state.phase !== "playing" || state.scoring.burnout)
    throw new Error("No team play can resolve now");
  seatTeam(controller);
  const zones = state.scoring.cards[owner];
  const cardId = zones.hand[slot];
  if (!Number.isInteger(slot) || !cardId || getGameplayCard(cardId).kind !== "unit")
    throw new Error("Expected a unit in that hand slot");
  return enterTeamUnit(
    {
      ...state,
      scoring: {
        ...state.scoring,
        cards: {
          ...state.scoring.cards,
          [owner]: { ...zones, hand: zones.hand.filter((_, i) => i !== slot) },
        },
      },
    },
    cardId,
    owner,
    controller,
    `base:${controller}`,
    ready,
  );
}

function enterTeamUnit(
  state: PlayingTeamMatch,
  cardId: string,
  owner: TeamSeat,
  controller: TeamSeat,
  location: TeamLocation,
  ready: boolean,
): PlayingTeamMatch {
  const units = state.scoring.units ?? [];
  const unit: TeamUnit = {
    id: (state.scoring.lastUnitId ?? units.at(-1)?.id ?? 0) + 1,
    cardId,
    owner,
    controller,
    location,
    ready,
  };
  return {
    ...state,
    scoring: {
      ...state.scoring,
      invited: undefined,
      units: [...units, unit],
      lastUnitId: unit.id,
      ...(cardId === "ogn-199-298"
        ? {
            pendingTideturners: [
              ...(state.scoring.pendingTideturners ?? []),
              { source: unit.id, controller },
            ],
          }
        : {}),
    },
  };
}

function teamTurnNumber(state: PlayingTeamMatch) {
  return Object.values(state.scoring.turns).reduce((a, b) => a + b, 0);
}

/** Pay one Power of any domain to hide Tideturner at a personally controlled field. */
export function hideTeamTideturner(
  state: TeamMatchState,
  actor: TeamSeat,
  handSlot: number,
  field: TeamSeat,
  payment: { zone: "ready" | "exhausted"; slot: number },
): PlayingTeamMatch {
  if (
    state.phase !== "playing" ||
    state.scoring.turnPlayer !== actor ||
    state.scoring.burnout ||
    state.scoring.showdown ||
    state.scoring.combatDamage ||
    teamResponse(state) ||
    state.scoring.pendingTideturners?.length
  )
    throw new Error("Hide during your open turn");
  const zones = state.scoring.cards[actor];
  const cardId = zones.hand[handSlot];
  if (!Number.isInteger(handSlot) || cardId !== "ogn-199-298")
    throw new Error("Choose Tideturner from your hand");
  const battlefield = state.battlefields.find((b) => b.owner === field);
  if (!battlefield || state.scoring.control[field] !== actor)
    throw new Error("You must control that battlefield");
  const hidden = state.scoring.hidden ?? [];
  const capacity = getGameplayCard(battlefield.cardId).behavior?.passive === "extraHidden" ? 2 : 1;
  if (hidden.filter((c) => c.field === field).length >= capacity)
    throw new Error("No free hidden slot");
  const pool = state.scoring.runes[actor];
  const available = pool[payment.zone] ?? [];
  const rune = available[payment.slot];
  if (!Number.isInteger(payment.slot) || !rune)
    throw new Error("Choose a rune to recycle for Power");
  return {
    ...state,
    scoring: {
      ...state.scoring,
      invited: undefined,
      hidden: [...hidden, { cardId, controller: actor, field, turn: teamTurnNumber(state) }],
      runes: {
        ...state.scoring.runes,
        [actor]: {
          ...pool,
          deck: [...pool.deck, rune],
          [payment.zone]: available.filter((_, i) => i !== payment.slot),
        },
      },
      cards: {
        ...state.scoring.cards,
        [actor]: { ...zones, hand: zones.hand.filter((_, i) => i !== handSlot) },
      },
    },
  };
}

export function playTeamHiddenTideturner(
  state: TeamMatchState,
  actor: TeamSeat,
  field: TeamSeat,
  slot = 0,
): PlayingTeamMatch {
  if (state.phase !== "playing") throw new Error("No team game in progress");
  const response = requireTeamReactionTiming(state, actor);
  const hidden = state.scoring.hidden ?? [];
  const card = hidden.filter((c) => c.field === field && c.controller === actor)[slot];
  if (!Number.isInteger(slot) || !card || state.scoring.control[field] !== actor)
    throw new Error("Choose your hidden Tideturner");
  if (card.turn >= teamTurnNumber(state)) throw new Error("Wait until a later turn");
  const location = `field:${field}` as const;
  if (
    state.scoring.units?.some(
      (u) =>
        u.location === location &&
        u.controller !== actor &&
        seatTeam(u.controller) === seatTeam(actor),
    )
  )
    throw new Error("A teammate already occupies this battlefield");

  if (
    state.scoring.units?.some(
      (u) =>
        u.location === location &&
        seatTeam(u.controller) !== seatTeam(actor) &&
        getGameplayCard(u.cardId).behavior?.passive === "forbidHiddenHere",
    )
  )
    throw new Error("Hidden cards cannot be revealed here");
  return enterTeamUnit(
    {
      ...state,
      scoring: {
        ...state.scoring,
        invited: undefined,
        hidden: hidden.filter((c) => c !== card),
        response: response && { ...response, priority: actor, passes: 0 },
      },
    },
    card.cardId,
    actor,
    actor,
    location,
    false,
  );
}

/** Core 144: validate the whole declaration before paying its simultaneous exhaust cost. */
export function standardMoveTeamUnits(
  state: TeamMatchState,
  actor: TeamSeat,
  ids: readonly number[],
  destination: TeamLocation,
  power: readonly RuneSlot[] = [],
): PlayingTeamMatch {
  if (
    state.phase !== "playing" ||
    state.scoring.turnPlayer !== actor ||
    state.scoring.burnout ||
    state.scoring.showdown ||
    state.scoring.combatDamage ||
    teamResponse(state) ||
    state.scoring.pendingTideturners?.length
  )
    throw new Error("Move during your neutral open turn");
  const selected = new Set(ids);
  if (!ids.length || selected.size !== ids.length) throw new Error("Choose distinct units to move");
  const field = state.battlefields.find((f) => destination === `field:${f.owner}`);
  const units = state.scoring.units ?? [];
  const choices = ids.map((id) => {
    const unit = units.find((u) => u.id === id);
    if (!unit || unit.controller !== actor || !unit.ready)
      throw new Error("Choose ready units you control");
    if (teamMovement(state, unit, destination)?.type !== "moved")
      throw new Error("Invalid standard move destination");
    if (field && unit.location.startsWith("field:")) {
      const origin = state.battlefields.find((f) => unit.location === `field:${f.owner}`);
      if (
        !getGameplayCard(unit.cardId).behavior?.keywords?.ganking &&
        !(origin && getGameplayCard(origin.cardId).behavior?.passive === "hillock") &&
        !getGameplayCard(field.cardId).behavior?.unitsMoveHereFromAnywhere
      )
        throw new Error("Battlefield-to-battlefield movement requires Ganking");
    }
    return { unit, destination };
  });
  const tax = units
    .filter((u) => u.location === destination && seatTeam(u.controller) !== seatTeam(actor))
    .reduce(
      (cost, u) =>
        cost +
        (getGameplayCard(u.cardId).behavior?.enemyGroupMoveHerePower ?? 0) * (ids.length - 1),
      0,
    );
  const pool = state.scoring.runes[actor];
  const paid = tax || power.length ? recycleRunePower(pool, power, tax) : pool;
  const defender = units.find(
    (unit) => unit.location === destination && unit.controller !== actor,
  )?.controller;
  const moved = applyTeamMoves(
    {
      ...state,
      scoring: {
        ...state.scoring,
        invited: undefined,
        runes: { ...state.scoring.runes, [actor]: paid },
        units: units.map((u) => (selected.has(u.id) ? { ...u, ready: false } : u)),
      },
    },
    choices,
  );
  if (!field || (!defender && state.scoring.control[field.owner] === actor)) return moved;
  return {
    ...moved,
    scoring: {
      ...moved.scoring,
      showdown: { field: field.owner, contender: actor, defender, focus: actor, passes: 0 },
    },
  };
}

function nextTeamSeat(state: PlayingTeamMatch, seat: TeamSeat) {
  return state.turnOrder[(state.turnOrder.indexOf(seat) + 1) % state.turnOrder.length];
}

export function passTeamShowdownFocus(state: TeamMatchState, actor: TeamSeat): TeamMatchState {
  if (state.phase !== "playing") throw new Error("No team game in progress");
  const window = state.scoring.showdown;
  if (
    !window ||
    window.focus !== actor ||
    teamResponse(state) ||
    state.scoring.pendingTideturners?.length
  )
    throw new Error("This player does not have open showdown focus");
  const scoring = { ...state.scoring, invited: undefined };
  if (window.passes + 1 < state.turnOrder.length)
    return {
      ...state,
      scoring: {
        ...scoring,
        showdown: { ...window, passes: window.passes + 1, focus: nextTeamSeat(state, actor) },
      },
    };
  const open = { ...state, scoring: { ...scoring, showdown: undefined } };
  const occupants = new Set(
    scoring.units?.filter((u) => u.location === `field:${window.field}`).map((u) => u.controller),
  );
  const defender = [...occupants].find((seat) => seat !== window.contender);
  if (defender && occupants.has(window.contender))
    return {
      ...open,
      scoring: {
        ...open.scoring,
        combatDamage: {
          field: window.field,
          attacker: window.contender,
          defender,
        },
      },
    };
  return resolveTeamBattlefieldControl(
    open,
    window.field,
    defender ?? (occupants.has(window.contender) ? window.contender : null),
  );
}

/** Each participant assigns damage in turn. Both assignments use the pre-damage board. */
export function assignTeamCombatDamage(
  state: TeamMatchState,
  actor: TeamSeat,
  order: readonly number[],
): TeamMatchState {
  if (state.phase !== "playing") throw new Error("No team game in progress");
  const combat = state.scoring.combatDamage;
  if (
    !combat ||
    combat.recall ||
    actor !== (combat.attackerDefeats ? combat.defender : combat.attacker)
  )
    throw new Error("No damage assignment for this seat");
  const units = state.scoring.units ?? [];
  const field = state.battlefields.findIndex((f) => f.owner === combat.field);
  const defeated = multiplayerCombatDefeats(
    state.rng,
    field,
    state.battlefields[field].cardId,
    combat.attacker,
    combat.defender,
    [state.legends?.[combat.attacker], state.legends?.[combat.defender]],
    units.map((u) => ({
      ...u,
      field: u.location.startsWith("base:")
        ? null
        : state.battlefields.findIndex((f) => u.location === `field:${f.owner}`),
    })),
    actor,
    order,
  );
  if (!combat.attackerDefeats)
    return {
      ...state,
      scoring: { ...state.scoring, combatDamage: { ...combat, attackerDefeats: defeated } },
    };
  const deaths = [...combat.attackerDefeats, ...defeated];
  const cost = getGameplayCard(state.battlefields[field].cardId).behavior?.battlefieldDeathRecall
    ?.cost.power;
  if (cost) {
    const pending = units
      .filter((u) => deaths.includes(u.id) && canPayTeamPower(state, u.controller, cost))
      .map((u) => u.id);
    if (pending.length)
      return {
        ...state,
        scoring: {
          ...state.scoring,
          combatDamage: { ...combat, recall: { cost, deaths, pending } },
        },
      };
  }
  return finishTeamCombat(state, combat, new Set(deaths));
}

function canPayTeamPower(state: PlayingTeamMatch, seat: TeamSeat, cost: number) {
  const runes = state.scoring.runes[seat];
  return runes.ready.length + (runes.exhausted?.length ?? 0) >= cost;
}

export function chooseTeamCombatRecall(
  state: TeamMatchState,
  actor: TeamSeat,
  id: number,
  payment?: readonly RuneSlot[],
): TeamMatchState {
  if (state.phase !== "playing") throw new Error("No team game in progress");
  const combat = state.scoring.combatDamage;
  const recall = combat?.recall;
  if (!combat || !recall) throw new Error("No combat recall is pending");
  const units = state.scoring.units ?? [];
  const start = state.turnOrder.indexOf(state.scoring.turnPlayer);
  const ordered = [...state.turnOrder.slice(start), ...state.turnOrder.slice(0, start)];
  const decidingSeat = ordered.find((seat) =>
    units.some((u) => u.controller === seat && recall.pending.includes(u.id)),
  );
  if (
    decidingSeat !== actor ||
    !units.some((u) => u.id === id && u.controller === actor && recall.pending.includes(id))
  )
    throw new Error("Choose a pending unit you control in turn order");
  const runes = state.scoring.runes;
  const next = payment
    ? {
        ...state,
        scoring: {
          ...state.scoring,
          runes: { ...runes, [actor]: recycleRunePower(runes[actor], payment, recall.cost) },
          units: units.map((u) =>
            u.id === id ? { ...u, ready: false, location: `base:${actor}` as const } : u,
          ),
        },
      }
    : state;
  const deaths = payment ? recall.deaths.filter((other) => other !== id) : recall.deaths;
  const pending = recall.pending.filter(
    (other) =>
      other !== id &&
      units.some((u) => u.id === other && canPayTeamPower(next, u.controller, recall.cost)),
  );
  if (pending.length)
    return {
      ...next,
      scoring: {
        ...next.scoring,
        combatDamage: { ...combat, recall: { ...recall, deaths, pending } },
      },
    };
  return finishTeamCombat(next, combat, new Set(deaths));
}

function finishTeamCombat(
  state: PlayingTeamMatch,
  combat: NonNullable<TeamScoring["combatDamage"]>,
  deaths: ReadonlySet<number>,
): TeamMatchState {
  const units = state.scoring.units ?? [];
  const cards = { ...state.scoring.cards };
  for (const unit of units.filter((u) => deaths.has(u.id))) {
    const zones = cards[unit.owner];
    cards[unit.owner] = { ...zones, trash: [...zones.trash, unit.cardId] };
  }
  const atField = `field:${combat.field}`;
  const survivors = units.filter((u) => !deaths.has(u.id));
  const defending = survivors.some(
    (u) => u.location === atField && u.controller === combat.defender,
  );
  const attacking = survivors.some(
    (u) => u.location === atField && u.controller === combat.attacker,
  );
  const remaining = survivors.map((u) =>
    defending && u.location === atField && u.controller === combat.attacker
      ? { ...u, location: `base:${u.controller}` as const }
      : u,
  );
  return resolveTeamBattlefieldControl(
    { ...state, scoring: { ...state.scoring, units: remaining, cards, combatDamage: undefined } },
    combat.field,
    defending ? combat.defender : attacking ? combat.attacker : null,
  );
}

/** Resolve one instructed unit move after targets and costs have been settled. */
export function resolveTeamUnitMove(
  state: TeamMatchState,
  id: number,
  destination: TeamLocation,
): PlayingTeamMatch {
  if (state.phase !== "playing" || state.scoring.burnout)
    throw new Error("No team movement can resolve now");
  const units = state.scoring.units ?? [];
  const unit = units.find((u) => u.id === id);
  if (!unit) throw new Error("Unknown moving unit");
  return applyTeamMoves(state, [{ unit, destination }]);
}

function teamMovement(state: PlayingTeamMatch, unit: TeamUnit, destination: TeamLocation) {
  const units = state.scoring.units ?? [];
  const home: TeamLocation = `base:${unit.controller}`;
  if (unit.location === destination) return undefined;
  const field = state.battlefields.find((f) => destination === `field:${f.owner}`);
  if (!field && !turnOrder.some((s) => destination === `base:${s}`))
    throw new Error("Unknown team destination");
  const occupants = new Set(
    units.filter((u) => u.location === destination).map((u) => u.controller),
  );
  const combat = state.scoring.showdown;
  const outsideCombat =
    combat?.defender &&
    combat.field === field?.owner &&
    (!occupants.has(unit.controller) ||
      (unit.controller !== combat.contender && unit.controller !== combat.defender));
  const invalid = field
    ? outsideCombat ||
      [...occupants].some(
        (s) => s !== unit.controller && seatTeam(s) === seatTeam(unit.controller),
      ) ||
      (!occupants.has(unit.controller) && occupants.size >= 2)
    : destination !== home;
  const location = invalid ? home : destination;
  const origin = state.battlefields.find((f) => unit.location === `field:${f.owner}`);
  if (
    !invalid &&
    location === home &&
    (getGameplayCard(unit.cardId).behavior?.cannotMoveToBase ||
      (origin && getGameplayCard(origin.cardId).behavior?.passive === "lair") ||
      units.some((u) => getGameplayCard(u.cardId).behavior?.passive === "forbidMoveToBase"))
  )
    return undefined;
  return {
    unit: unit.id,
    type: invalid ? ("recalled" as const) : ("moved" as const),
    from: unit.location,
    to: location,
  };
}

/** Determine each move against the original board, then check control on the resulting board. */
function applyTeamMoves(
  state: PlayingTeamMatch,
  choices: { unit: TeamUnit; destination: TeamLocation }[],
): PlayingTeamMatch {
  const moves = choices.flatMap(
    ({ unit, destination }) => teamMovement(state, unit, destination) ?? [],
  );
  if (!moves.length) return settleVacatedFields(state);
  const units = (state.scoring.units ?? []).map((unit) => {
    const move = moves.find((entry) => entry.unit === unit.id);
    return move ? { ...unit, location: move.to } : unit;
  });
  const vacatedFields = new Set(state.scoring.vacatedFields);
  for (const { owner } of state.battlefields) {
    if (moves.some((move) => move.from === `field:${owner}`)) vacatedFields.add(owner);
  }
  return settleVacatedFields({
    ...state,
    scoring: {
      ...state.scoring,
      units,
      vacatedFields: [...vacatedFields],
      lastMovement: moves.at(-1),
    },
  });
}

function settleVacatedFields(state: PlayingTeamMatch): PlayingTeamMatch {
  if (
    !state.scoring.vacatedFields?.length ||
    teamResponse(state) ||
    state.scoring.pendingTideturners?.length
  )
    return state;
  const control = { ...state.scoring.control };
  for (const field of state.scoring.vacatedFields) {
    if (state.scoring.showdown?.field === field || state.scoring.combatDamage?.field === field)
      continue;
    if (
      !state.scoring.units?.some(
        (u) => u.location === `field:${field}` && u.controller === control[field],
      )
    )
      delete control[field];
  }
  return discardUncontrolledHidden({
    ...state,
    scoring: { ...state.scoring, control, vacatedFields: undefined },
  });
}

function teamExchangeChoices(
  state: PlayingTeamMatch,
  actor: TeamSeat,
  sourceId: number,
  targetId?: number,
) {
  const source = state.scoring.units?.find((unit) => unit.id === sourceId);
  const target = state.scoring.units?.find((unit) => unit.id === targetId);
  const filter = getGameplayCard("ogn-199-298").behavior!.triggers![0].targets![0];
  if (
    !source ||
    !target ||
    !matchesTeamControllerRelation(actor, target.controller, filter.relation) ||
    (filter.elsewhere && source.location === target.location)
  )
    return [];
  return [
    { unit: source, destination: target.location },
    { unit: target, destination: source.location },
  ];
}

/** Select a target when finalizing the trigger, or decline its optional effect. */
export function chooseTeamTideturnerTarget(
  state: TeamMatchState,
  actor: TeamSeat,
  sourceId: number,
  targetId?: number,
): PlayingTeamMatch {
  if (state.phase !== "playing" || state.scoring.burnout)
    throw new Error("No team ability can resolve now");
  const pending = state.scoring.pendingTideturners ?? [];
  const oldest = pending.find((entry) => entry.target === undefined);
  if (!oldest || oldest.source !== sourceId || oldest.controller !== actor)
    throw new Error("No Tideturner choice for this player");
  if (targetId !== undefined && !teamExchangeChoices(state, actor, sourceId, targetId).length)
    throw new Error("Choose a unit you control at another location");
  return settleVacatedFields({
    ...state,
    scoring: {
      ...state.scoring,
      invited: undefined,
      ...(state.scoring.showdown && targetId === undefined && !teamResponse(state)
        ? {
            showdown: {
              ...state.scoring.showdown,
              passes: 0,
              focus: nextTeamSeat(state, state.scoring.showdown.focus),
            },
          }
        : {}),
      ...(targetId === undefined
        ? {}
        : {
            response: appendTeamChainItem(state, {
              type: "tideturner",
              source: sourceId,
              controller: actor,
            }),
          }),
      pendingTideturners: pending.flatMap((entry) =>
        entry.source !== sourceId
          ? [entry]
          : targetId === undefined
            ? []
            : [{ ...entry, target: targetId }],
      ),
    },
  });
}

export function resolveTeamTideturnerTrigger(
  state: TeamMatchState,
  sourceId: number,
): PlayingTeamMatch {
  if (state.phase !== "playing" || state.scoring.burnout)
    throw new Error("No team ability can resolve now");
  const pending = state.scoring.pendingTideturners ?? [];
  const trigger = pending.find((entry) => entry.source === sourceId);
  if (!trigger || trigger.target === undefined) throw new Error("No finalized Tideturner trigger");
  const response = teamResponse(state);
  const top = response?.items.at(-1);
  if (
    !response ||
    top?.type !== "tideturner" ||
    top.source !== sourceId ||
    response.passes !== state.turnOrder.length
  )
    throw new Error("All seats must pass on the newest item");
  const next = {
    ...state,
    scoring: {
      ...state.scoring,
      response: afterTeamResolution(response),
      pendingTideturners: pending.filter((entry) => entry.source !== sourceId),
    },
  };
  return applyTeamMoves(
    next,
    teamExchangeChoices(state, trigger.controller, sourceId, trigger.target),
  );
}

/** Trusted resolution of gear entering its controller's base from hand. */
export function resolveTeamSyrenFromHand(
  state: TeamMatchState,
  actor: TeamSeat,
  slot: number,
): PlayingTeamMatch {
  if (state.phase !== "playing" || state.scoring.burnout)
    throw new Error("No team play can resolve now");
  const zones = state.scoring.cards[actor];
  const cardId = zones.hand[slot];
  if (!Number.isInteger(slot) || !cardId || getGameplayCard(cardId).name !== "The Syren")
    throw new Error("Choose The Syren from your hand");
  return {
    ...state,
    scoring: {
      ...state.scoring,
      invited: undefined,
      gear: [...(state.scoring.gear ?? []), { cardId, controller: actor, ready: true }],
      cards: {
        ...state.scoring.cards,
        [actor]: { ...zones, hand: zones.hand.filter((_, i) => i !== slot) },
      },
    },
  };
}

type TeamMoveSource =
  | { type: "syren"; gearSlot: number }
  | { type: "unforgiven"; destination: TeamLocation };

export function activateTeamMoveAbility(
  state: TeamMatchState,
  actor: TeamSeat,
  source: TeamMoveSource,
  targetId: number,
  runeSlots: readonly number[],
): PlayingTeamMatch {
  if (
    state.phase !== "playing" ||
    state.scoring.turnPlayer !== spellOrAbilityPrioritySeat(state, actor) ||
    state.scoring.burnout ||
    state.scoring.showdown ||
    state.scoring.combatDamage ||
    teamResponse(state) ||
    state.scoring.pendingTideturners?.length
  )
    throw new Error("Activate during your open turn");
  const gear = source.type === "syren" ? state.scoring.gear?.[source.gearSlot] : undefined;
  const cardId = source.type === "syren" ? gear?.cardId : state.legends?.[actor];
  const name = source.type === "syren" ? "The Syren" : "Unforgiven";
  if (
    !cardId ||
    getGameplayCard(cardId).name !== name ||
    (source.type === "syren"
      ? !gear?.ready || gear.controller !== actor
      : state.scoring.exhaustedLegends?.[actor])
  )
    throw new Error("Choose your ready ability source");
  const ability = getGameplayCard(cardId).behavior!.activated![0];
  const target = state.scoring.units?.find((u) => u.id === targetId);
  if (
    !target ||
    !matchesTeamControllerRelation(actor, target.controller, ability.targets![0].relation) ||
    (ability.targets![0].battlefield && !target.location.startsWith("field:"))
  )
    throw new Error("Choose a legal friendly unit");
  if (source.type === "unforgiven") {
    const home = `base:${target.controller}`;
    if (
      source.destination === target.location ||
      (source.destination !== home &&
        (target.location !== home ||
          !state.battlefields.some((f) => source.destination === `field:${f.owner}`)))
    )
      throw new Error("Choose a move to or from the unit's own base");
  }
  const runes = payTeamEnergy(state, actor, runeSlots, ability.cost!.energy);
  const item: TeamChainItem =
    source.type === "syren"
      ? { type: "syren", controller: actor, target: targetId }
      : {
          type: "unforgiven",
          controller: actor,
          target: targetId,
          destination: source.destination,
        };
  return {
    ...state,
    scoring: {
      ...state.scoring,
      runes,
      invited: undefined,
      response: appendTeamChainItem(state, item),
      ...(source.type === "syren"
        ? {
            gear: state.scoring.gear!.map((g, i) =>
              i === source.gearSlot ? { ...g, ready: false } : g,
            ),
          }
        : { exhaustedLegends: { ...state.scoring.exhaustedLegends, [actor]: true } }),
    },
  };
}

/** Resolve The Syren's activated ability after its chain item has been paid for and finalized. */
export function resolveTeamSyrenAbility(
  state: TeamMatchState,
  actor: TeamSeat,
  targetId: number,
): PlayingTeamMatch {
  if (state.phase !== "playing" || state.scoring.burnout)
    throw new Error("No team ability can resolve now");
  const target = state.scoring.units?.find((unit) => unit.id === targetId);
  const ability = getGameplayCard("ogn-184-298").behavior!.activated![0];
  const filter = ability.targets![0];
  if (
    !target ||
    !matchesTeamControllerRelation(actor, target.controller, filter.relation) ||
    (filter.battlefield && !target.location.startsWith("field:"))
  )
    return state;
  return resolveTeamUnitMove(state, target.id, `base:${target.controller}`);
}

/** Resolve Unforgiven's finalized base-linked choice using the target's current controller. */
export function resolveTeamUnforgivenAbility(
  state: TeamMatchState,
  actor: TeamSeat,
  targetId: number,
  destination: TeamLocation,
): PlayingTeamMatch {
  if (state.phase !== "playing" || state.scoring.burnout)
    throw new Error("No team ability can resolve now");
  const target = state.scoring.units?.find((unit) => unit.id === targetId);
  const ability = getGameplayCard("ogn-259-298").behavior!.activated![0];
  if (
    !target ||
    !matchesTeamControllerRelation(actor, target.controller, ability.targets![0].relation)
  )
    return state;
  const home: TeamLocation = `base:${target.controller}`;
  if (
    (target.location !== home && destination !== home) ||
    (destination !== home && !destination.startsWith("field:"))
  )
    throw new Error("Choose a move to or from the unit's own base");
  return resolveTeamUnitMove(state, target.id, destination);
}

// Games serialized before team response windows stored finalized triggers in insertion order.
function teamResponse(state: PlayingTeamMatch): TeamResponseWindow | undefined {
  if (state.scoring.response) return state.scoring.response;
  const items: TeamChainItem[] = (state.scoring.pendingTideturners ?? [])
    .filter((entry) => entry.target !== undefined)
    .map((entry) => ({ type: "tideturner", controller: entry.controller, source: entry.source }));
  const top = items.at(-1);
  return top && { items, priority: top.controller, passes: 0 };
}
function appendTeamChainItem(state: PlayingTeamMatch, item: TeamChainItem): TeamResponseWindow {
  return {
    items: [...(teamResponse(state)?.items ?? []), item],
    priority: item.controller,
    passes: 0,
  };
}
function afterTeamResolution(response: TeamResponseWindow): TeamResponseWindow | undefined {
  const items = response.items.slice(0, -1);
  const top = items.at(-1);
  return top && { items, priority: top.controller, passes: 0 };
}
function requireTeamPriority(state: PlayingTeamMatch, actor: TeamSeat) {
  const window = teamResponse(state);
  if (
    state.scoring.burnout ||
    state.scoring.pendingTideturners?.some((entry) => entry.target === undefined) ||
    !window ||
    window.priority !== actor
  )
    throw new Error("This player does not have chain priority");
  return window;
}
export function inviteTeamPlay(
  state: TeamMatchState,
  actor: TeamSeat,
  partner: TeamSeat,
): PlayingTeamMatch {
  if (
    state.phase !== "playing" ||
    actor !== state.scoring.turnPlayer ||
    actor === partner ||
    seatTeam(actor) !== seatTeam(partner)
  )
    throw new Error("Only the turn player may invite their teammate");
  requireTeamReactionTiming(state, actor);
  return { ...state, scoring: { ...state.scoring, invited: partner } };
}

function spellOrAbilityPrioritySeat(state: PlayingTeamMatch, actor: TeamSeat) {
  return state.scoring.invited === actor ? state.scoring.turnPlayer : actor;
}

function requireTeamReactionTiming(state: PlayingTeamMatch, actor: TeamSeat) {
  if (teamResponse(state)) return requireTeamPriority(state, actor);
  if (
    (state.scoring.showdown?.focus ?? state.scoring.turnPlayer) !== actor ||
    state.scoring.combatDamage ||
    state.scoring.burnout ||
    state.scoring.pendingTideturners?.length
  )
    throw new Error("This player does not have priority");
}

function flashCanTarget(actor: TeamSeat, unit: TeamUnit) {
  const filter = getGameplayCard("ogs-011-024").behavior!.targets![0];
  return (
    matchesTeamControllerRelation(actor, unit.controller, filter.relation) &&
    unit.location.startsWith("field:")
  );
}
function payTeamEnergy(
  state: PlayingTeamMatch,
  actor: TeamSeat,
  runeSlots: readonly number[],
  cost: number,
) {
  return {
    ...state.scoring.runes,
    [actor]: spendReadyRuneEnergy(state.scoring.runes[actor], runeSlots, cost),
  };
}
/** Pay Flash's printed Energy cost using the selected ready runes. */
export function reactWithTeamFlash(
  state: TeamMatchState,
  actor: TeamSeat,
  slot: number,
  targets: readonly number[],
  runeSlots: readonly number[],
): PlayingTeamMatch {
  if (state.phase !== "playing") throw new Error("No team game in progress");
  requireTeamReactionTiming(state, spellOrAbilityPrioritySeat(state, actor));
  const zones = state.scoring.cards[actor];
  const cardId = zones.hand[slot];
  if (!Number.isInteger(slot) || cardId !== "ogs-011-024")
    throw new Error("Choose Flash from your hand");
  const card = getGameplayCard(cardId);
  const units = state.scoring.units ?? [];
  const maximum = card.behavior!.targets![0].max;
  if (
    typeof maximum !== "number" ||
    targets.length > maximum ||
    new Set(targets).size !== targets.length ||
    targets.some((id) => !units.some((u) => u.id === id && flashCanTarget(actor, u)))
  )
    throw new Error("Choose up to two distinct friendly units at battlefields");
  return finalizeTeamSpell(state, slot, runeSlots, {
    type: "flash",
    controller: actor,
    cardId,
    targets: [...targets],
  });
}

export function playTeamRetreat(
  state: TeamMatchState,
  actor: TeamSeat,
  slot: number,
  target: number,
  runeSlots: readonly number[],
): PlayingTeamMatch {
  if (state.phase !== "playing") throw new Error("No team game in progress");
  requireTeamReactionTiming(state, spellOrAbilityPrioritySeat(state, actor));
  const cardId = state.scoring.cards[actor].hand[slot];
  if (!Number.isInteger(slot) || !cardId || getGameplayCard(cardId).name !== "Retreat")
    throw new Error("Choose Retreat from your hand");
  const unit = state.scoring.units?.find((u) => u.id === target);
  if (
    !unit ||
    !matchesTeamControllerRelation(
      actor,
      unit.controller,
      getGameplayCard(cardId).behavior!.targets![0].relation,
    )
  )
    throw new Error("Choose a friendly unit");
  return finalizeTeamSpell(state, slot, runeSlots, {
    type: "retreat",
    controller: actor,
    cardId,
    target,
  });
}

function finalizeTeamSpell(
  state: PlayingTeamMatch,
  slot: number,
  runeSlots: readonly number[],
  item: Extract<TeamChainItem, { type: "flash" | "retreat" }>,
): PlayingTeamMatch {
  const actor = item.controller;
  const zones = state.scoring.cards[actor];
  return {
    ...state,
    scoring: {
      ...state.scoring,
      invited: undefined,
      response: appendTeamChainItem(state, item),
      cards: {
        ...state.scoring.cards,
        [actor]: { ...zones, hand: zones.hand.filter((_, i) => i !== slot) },
      },
      runes: payTeamEnergy(state, actor, runeSlots, getGameplayCard(item.cardId).cost.energy),
    },
  };
}

function resolveTeamRetreat(
  state: PlayingTeamMatch,
  item: Extract<TeamChainItem, { type: "retreat" }>,
): PlayingTeamMatch {
  const units = state.scoring.units ?? [];
  const unit = units.find((u) => u.id === item.target);
  if (
    !unit ||
    !matchesTeamControllerRelation(
      item.controller,
      unit.controller,
      getGameplayCard(item.cardId).behavior!.targets![0].relation,
    )
  )
    return state;
  const owner = unit.owner;
  const zones = state.scoring.cards[owner];
  const runes = state.scoring.runes[owner];
  const field = state.battlefields.find((f) => unit.location === `field:${f.owner}`);
  return {
    ...state,
    scoring: {
      ...state.scoring,
      units: units.filter((u) => u.id !== unit.id),
      lastUnitId: state.scoring.lastUnitId ?? units.at(-1)!.id,
      vacatedFields: field
        ? [...new Set([...(state.scoring.vacatedFields ?? []), field.owner])]
        : state.scoring.vacatedFields,
      cards: { ...state.scoring.cards, [owner]: { ...zones, hand: [...zones.hand, unit.cardId] } },
      runes: {
        ...state.scoring.runes,
        [owner]: {
          ...runes,
          deck: runes.deck.slice(1),
          exhausted: [...(runes.exhausted ?? []), ...runes.deck.slice(0, 1)],
        },
      },
    },
  };
}
export function passTeamChainPriority(state: TeamMatchState, actor: TeamSeat): PlayingTeamMatch {
  if (state.phase !== "playing") throw new Error("No team game in progress");
  const current = state.scoring.invited
    ? { ...state, scoring: { ...state.scoring, invited: undefined } }
    : state;
  const next = settleVacatedFields(passTeamPriority(current, actor));
  const window = next.scoring.showdown;
  if (!window || teamResponse(next)) return next;
  return {
    ...next,
    scoring: {
      ...next.scoring,
      showdown: { ...window, focus: nextTeamSeat(next, window.focus), passes: 0 },
    },
  };
}
function passTeamPriority(state: PlayingTeamMatch, actor: TeamSeat): PlayingTeamMatch {
  const response = requireTeamPriority(state, actor);
  const passes = response.passes + 1;
  const next = {
    ...state,
    scoring: {
      ...state.scoring,
      response: {
        ...response,
        passes,
        priority: state.turnOrder[(state.turnOrder.indexOf(actor) + 1) % state.turnOrder.length],
      },
    },
  };
  if (passes < state.turnOrder.length) return next;
  const top = response.items.at(-1)!;
  if (top.type === "tideturner") return resolveTeamTideturnerTrigger(next, top.source);
  if (top.type === "syren" || top.type === "unforgiven") {
    const resolved = {
      ...state,
      scoring: { ...state.scoring, response: afterTeamResolution(response) },
    };
    if (top.type === "syren") return resolveTeamSyrenAbility(resolved, top.controller, top.target);
    const unit = state.scoring.units?.find((u) => u.id === top.target);
    if (
      !unit ||
      (top.destination !== `base:${unit.controller}` &&
        (unit.location !== `base:${unit.controller}` || !top.destination.startsWith("field:")))
    )
      return resolved;
    return resolveTeamUnforgivenAbility(resolved, top.controller, top.target, top.destination);
  }
  const zones = state.scoring.cards[top.controller];
  const resolved: PlayingTeamMatch = {
    ...state,
    scoring: {
      ...state.scoring,
      response: afterTeamResolution(response),
      cards: {
        ...state.scoring.cards,
        [top.controller]: { ...zones, trash: [...zones.trash, top.cardId] },
      },
    },
  };
  if (top.type === "retreat") return resolveTeamRetreat(resolved, top);
  const moves = (state.scoring.units ?? [])
    .filter((unit) => top.targets.includes(unit.id) && flashCanTarget(top.controller, unit))
    .map((unit) => ({ unit, destination: `base:${unit.controller}` as const }));
  return applyTeamMoves(resolved, moves);
}
