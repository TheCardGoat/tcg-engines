import { createLimitedSeries } from "./limited-series.ts";
import { registerLimitedDeck, type LimitedRegistration } from "./limited-deck.ts";
import {
  matchesWordingRequest,
  validWordingRequest,
  type WordingRequest,
  type WordingAnswer,
} from "./watcher-wording.ts";
import {
  eventRoundPairings,
  type EventDrop,
  type LimitedPossessions,
  type EventRoundPairings,
} from "./event-attendance.ts";
import type { CardCorrection } from "./marked-cards.ts";
import {
  checkPairingPhysicalCards,
  type OfficialProxy,
  type PairingCardInspection,
} from "./physical-cards.ts";
import type { ConductIncident, TournamentIncident } from "./tournament-error.ts";
import type { GameplayIncident } from "./gameplay-warning.ts";
import { validateEventRoster } from "./event-eligibility.ts";
import type { EventEligibility, EventLevel } from "./event-eligibility.ts";
import { riftboundConstructedPolicy } from "@tcg/riftbound-types";
import type { RiftboundBanList } from "@tcg/riftbound-types";
import { selectRandomDeckChecks } from "./deck-check.ts";
import { adjudicateMatch, createMatch } from "./match.ts";
import type { MatchAdjudication, MatchConfig, MatchState } from "./match.ts";
import { deckIssues } from "./setup.ts";
import type { DeckList } from "./types.ts";

interface Entrant {
  drop?: EventDrop;
  id: string;
  deck?: DeckList;
  submitted: boolean;
}

export interface StandardEvent {
  round?: number;
  finalSwissRound?: number;
  limitedWithdrawals?: (LimitedPossessions & { entrant: string; round: number })[];
  limitedStages?: {
    firstRound: number;
    lastRound: number;
    registrations: { entrant: string; registration: LimitedRegistration }[];
  }[];
  cutRanks?: string[];
  playoffPrizePolicy?: {
    majorStreamed: boolean;
    prizeKinds: readonly ("cash" | "storeCredit" | "unopenedProduct" | "other")[];
  };
  evenPrizeSplit?: { round: number; recipients: string[]; disposition: "continue" | "end" };
  finalPrizeAgreement?: {
    winner: string;
    runnerUp: string;
    firstPrize: string;
    secondPrize: string;
  };
  playoffResults?: { round: number; winner: string; loser: string }[];
  initialCutPairings?: EventRoundPairings;
  roundPairings?: EventRoundPairings[];
  seatedBeforeRound?: { round: number; entrant: string; table: number }[];
  id?: string;
  cardCorrections?: CardCorrection[];
  officialProxies?: OfficialProxy[];
  tournamentIncidents?: TournamentIncident[];
  conductIncidents?: ConductIncident[];
  openingNotices?: string[];
  wordingRequests?: (WordingRequest & { entrant: string; text?: string })[];
  gameplayIncidents?: GameplayIncident[];
  phase: "registration" | "started" | "finished";
  level?: EventLevel;
  requiresRegistration: boolean;
  banList: RiftboundBanList;
  standardSets?: MatchConfig["standardSets"];
  entrants: Entrant[];
  deckCheckPlan?: { id: string; selected: string[]; completed: string[] };
}

/** Tournament 401.1. Selecting a playable deck and formally submitting it are separate decisions. */
export function createStandardEvent(
  players: readonly string[],
  level: EventLevel,
  options: {
    playoffPrizePolicy?: StandardEvent["playoffPrizePolicy"];
    headJudgeRequiresRegistration?: boolean;
    banList?: RiftboundBanList;
    eligibility?: EventEligibility;
    standardSets?: MatchConfig["standardSets"];
  } = {},
): StandardEvent {
  if (new Set(players).size !== players.length) throw new Error("Duplicate event entrant");
  if (options.eligibility) validateEventRoster(players, level, options.eligibility);
  return {
    id: crypto.randomUUID(),
    ...(options.playoffPrizePolicy && {
      playoffPrizePolicy: structuredClone(options.playoffPrizePolicy),
    }),
    phase: "registration",
    level,
    requiresRegistration: level !== "casual" || !!options.headJudgeRequiresRegistration,
    banList: options.banList ?? riftboundConstructedPolicy.updatedAt,
    ...(options.standardSets ? { standardSets: [...options.standardSets] } : {}),
    entrants: players.map((id) => ({ id, submitted: false })),
  };
}

function entrant(event: StandardEvent, player: string): Entrant {
  const result = event.entrants.find((entry) => entry.id === player);
  if (!result) throw new Error("Unknown event entrant");
  return result;
}

function replaceDeck(
  event: StandardEvent,
  entry: Entrant,
  deck: DeckList,
  submitted: boolean,
): StandardEvent {
  if (entry.submitted) throw new Error("A submitted decklist cannot change");
  const errors = deckIssues(deck, true, "standard", event.banList, event.standardSets);
  if (errors.length) throw new Error(errors.join("; "));
  return {
    ...event,
    entrants: event.entrants.map((e) =>
      e.id === entry.id ? { ...e, deck: structuredClone(deck), submitted } : e,
    ),
  };
}

export function selectStandardEventDeck(
  event: StandardEvent,
  player: string,
  deck: DeckList,
  submit = false,
): StandardEvent {
  if (event.phase !== "registration")
    throw new Error("Deck selection closed at the start of round one");
  return replaceDeck(event, entrant(event, player), deck, submit);
}

/** Tournament 401.4. Check the entire field before the first pairing can play. */
export function startStandardEvent(event: StandardEvent, deckCheckSeed?: number): StandardEvent {
  if (event.phase !== "registration") throw new Error("Event already started");
  for (const entry of event.entrants) {
    if (event.requiresRegistration && !entry.submitted)
      throw new Error(`Missing deck registration for ${entry.id}`);
    if (!entry.deck) throw new Error(`Missing playable deck for ${entry.id}`);
  }
  const started: StandardEvent = {
    ...event,
    id: event.id ?? crypto.randomUUID(),
    ...(event.level === "professional" && {
      openingNotices: [
        "Improperly determining a winner at this Professional event results in disqualification.",
      ],
    }),
    phase: "started",
  };
  if (
    deckCheckSeed !== undefined ||
    event.level === "competitive" ||
    event.level === "professional"
  )
    started.deckCheckPlan = {
      id: crypto.randomUUID(),
      selected: selectRandomDeckChecks(
        started,
        deckCheckSeed ?? crypto.getRandomValues(new Uint32Array(1))[0],
      ),
      completed: [],
    };
  return started;
}

/** Trusted organizer decision under 401.1.b, effective for subsequent matches. */
export function authorizeStandardEventDeckChange(
  event: StandardEvent,
  player: string,
  deck: DeckList,
): StandardEvent {
  if (event.phase !== "started" || event.requiresRegistration)
    throw new Error("Organizer deck changes require an ongoing event with optional registration");
  return replaceDeck(event, entrant(event, player), deck, false);
}

function checkEventPairing(event: StandardEvent, seats: readonly [string, string]) {
  if (event.phase !== "started") throw new Error("Start the event before pairing players");
  if (seats[0] === seats[1]) throw new Error("Pair two different entrants");
  const posted = event.initialCutPairings;
  if (event.cutRanks && !posted) throw Error("Post the initial cut pairings first");
  if (posted && posted.round > (event.round ?? 1))
    throw Error("Start the posted cut round before creating its matches");
  const assignments = eventRoundPairings(event, event.round ?? 1);
  if (assignments && !assignments.tables.some((table) => seats.every((id) => table.includes(id))))
    throw Error("Choose a posted pairing for this round");
  if (posted && !assignments) throw Error("Post the playoff draw before pairing players");
  if (event.playoffResults?.some((result) => seats.includes(result.loser)))
    throw Error("A playoff loss eliminates the entrant");
  for (const id of seats) {
    const entry = entrant(event, id);
    if ((entry.drop && !assignments) || (event.cutRanks && !event.cutRanks.includes(id)))
      throw Error("Choose an eligible entrant for this pairing");
  }
  if (event.cardCorrections?.some((c) => seats.includes(c.entrant)))
    throw Error("Complete pending physical card corrections before the next pairing");
  return { posted, assignments };
}

function limitedStage(event: StandardEvent) {
  const round = event.round ?? 1;
  return event.limitedStages?.find(
    (stage) => stage.firstRound <= round && round <= stage.lastRound,
  );
}

/** Register the organizer-provided pools for an upcoming best-of-three Limited stage. */
export function registerEventLimitedStage(
  event: StandardEvent,
  firstRound: number,
  lastRound: number,
  registrations: readonly { entrant: string; registration: LimitedRegistration }[],
): StandardEvent {
  if (
    !Number.isSafeInteger(firstRound) ||
    !Number.isSafeInteger(lastRound) ||
    firstRound < (event.phase === "registration" ? 1 : (event.round ?? 1) + 1) ||
    lastRound < firstRound ||
    event.limitedStages?.some((s) => s.firstRound <= lastRound && firstRound <= s.lastRound)
  )
    throw Error("Choose an upcoming non-overlapping Limited stage");
  const eligible = event.entrants.filter(
    (e) =>
      !e.drop &&
      (!event.cutRanks || event.cutRanks.includes(e.id)) &&
      !event.playoffResults?.some((r) => r.loser === e.id),
  );
  const ids = new Set(registrations.map((r) => r.entrant));
  if (
    !ids.size ||
    ids.size !== registrations.length ||
    ids.size !== eligible.length ||
    eligible.some((e) => !ids.has(e.id))
  )
    throw Error("Provide one Limited registration per eligible entrant");
  const format = registrations[0].registration.pool.format;
  const checked = registrations.map(({ entrant, registration: { pool, deck } }) => {
    if (pool.format !== format || pool.bestOf !== 3)
      throw Error("Use the same best-of-three Limited format throughout the stage");
    return { entrant, registration: registerLimitedDeck(pool, deck) };
  });
  return {
    ...event,
    limitedStages: [
      ...(event.limitedStages ?? []),
      { firstRound, lastRound, registrations: checked },
    ],
  };
}

export function createEventLimitedSeries(event: StandardEvent, seats: readonly [string, string]) {
  const { posted, assignments } = checkEventPairing(event, seats);
  const stage = limitedStage(event);
  if (!stage) throw Error("No Limited stage for this event round");
  const registration = (id: string) => {
    const row = stage.registrations.find((r) => r.entrant === id);
    if (!row) throw Error("Missing Limited registration for this pairing");
    return row.registration;
  };
  const series = createLimitedSeries(registration(seats[0]), registration(seats[1]));
  series.eventId = event.id;
  series.eventSeats = [...seats];
  series.eventRound = event.round ?? 1;
  if (posted) series.eventRoundMode = "elimination";
  else if (assignments?.swiss || event.finalSwissRound === series.eventRound)
    series.eventRoundMode = "swiss";
  if (
    posted &&
    event.cutRanks &&
    event.finalSwissRound !== undefined &&
    (event.level === "professional" || event.level === "competitive")
  )
    series.chooser =
      event.cutRanks.indexOf(seats[0]) < event.cutRanks.indexOf(seats[1]) ? "p1" : "p2";
  return series;
}

export function createStandardEventMatch(
  event: StandardEvent,
  seats: readonly [string, string],
  config: Pick<
    MatchConfig,
    | "seed"
    | "bestOf"
    | "bestOfOneSideboarding"
    | "designatedPlayer"
    | "openDecklists"
    | "highOplPlayoffRanks"
    | "deviceRulings"
    | "outsideNotes"
    | "coverage"
  > & { physicalInspection?: PairingCardInspection },
) {
  const { posted, assignments } = checkEventPairing(event, seats);
  if (limitedStage(event)) throw Error("Use the Limited registrations for this round");
  const deck = (id: string) => {
    const selected = entrant(event, id).deck;
    if (!selected) throw new Error("Missing event deck");
    return selected;
  };
  const { physicalInspection, ...matchConfig } = config;
  if (physicalInspection) checkPairingPhysicalCards(event, seats, physicalInspection);
  let ranks = config.highOplPlayoffRanks;
  if (
    event.cutRanks &&
    event.finalSwissRound !== undefined &&
    (event.level === "competitive" || event.level === "professional")
  ) {
    const p1 = event.cutRanks.indexOf(seats[0]) + 1;
    const p2 = event.cutRanks.indexOf(seats[1]) + 1;
    // The cut may omit nonqualifiers, so compare relative order, not absolute rank numbers.
    if (ranks && Math.sign(ranks.p1 - ranks.p2) !== Math.sign(p1 - p2))
      throw Error("Playoff ranks must agree with the event's Swiss standings");
    ranks ??= { p1, p2 };
  }
  const match = createMatch({
    ...matchConfig,
    highOplPlayoffRanks: ranks,
    policy: "tournament",
    level: event.level,
    format: "standard",
    banList: event.banList,
    standardSets: event.standardSets,
    players: [deck(seats[0]), deck(seats[1])],
  });
  if ((event.round ?? 1) === 1 && event.openingNotices?.length)
    match.eventOpeningNotices = [...event.openingNotices];
  match.eventId = event.id;
  match.eventRound = event.round ?? 1;
  if (posted) match.eventRoundMode = "elimination";
  else if (assignments?.swiss || event.finalSwissRound === match.eventRound)
    match.eventRoundMode = "swiss";
  match.eventSeats = [...seats];
  if (event.deckCheckPlan) match.deckCheckPlanId = event.deckCheckPlan.id;
  return match;
}

/** The official submits a match from this event. Commit the updated event and match together. */
export function inspectStandardEventDecks(
  event: StandardEvent,
  match: MatchState,
  command: Extract<MatchAdjudication, { type: "checkPresentedDeck" }>,
) {
  const seats = match.eventSeats;
  if (
    event.phase !== "started" ||
    !seats ||
    match.eventId !== event.id ||
    match.deckCheckPlanId !== event.deckCheckPlan?.id
  )
    throw new Error("Choose an event pairing");
  for (const seat of seats) entrant(event, seat);
  const result = adjudicateMatch(match, command);
  if (!result.ok) throw new Error(result.error);
  const plan = event.deckCheckPlan;
  if (!plan) return { event, match: result.state };
  const checked = command.decks.map(({ player }) => seats[player === "p1" ? 0 : 1]);
  const completed = plan.selected.filter(
    (id) => plan.completed.includes(id) || checked.includes(id),
  );
  return { event: { ...event, deckCheckPlan: { ...plan, completed } }, match: result.state };
}

/** Requests made while building a deck or between pairings do not require a running match. */
export function requestEventWatcherWording(
  event: StandardEvent,
  player: string,
  request: WordingRequest,
): StandardEvent {
  entrant(event, player);
  if (!validWordingRequest(request)) throw Error("Name the card and your preferred language");
  return {
    ...event,
    wordingRequests: [
      ...(event.wordingRequests ?? []),
      {
        entrant: player,
        cardName: request.cardName.trim(),
        language: request.language.trim(),
      },
    ],
  };
}

/** Trusted event judge response to a specific request. Request numbers start at one. */
export function answerEventWatcherWording(
  event: StandardEvent,
  number: number,
  answer: WordingAnswer,
): StandardEvent {
  const requests = event.wordingRequests ?? [];
  const request = requests[number - 1];
  if (
    !Number.isSafeInteger(number) ||
    !request ||
    request.text !== undefined ||
    !matchesWordingRequest(request, answer)
  )
    throw Error("Answer an open wording request in its preferred language");
  return {
    ...event,
    wordingRequests: requests.map((r, i) => (i === number - 1 ? { ...r, text: answer.text } : r)),
  };
}
export function viewEventWatcherWording(event: StandardEvent, player: string) {
  entrant(event, player);
  return (event.wordingRequests ?? []).flatMap((r, i) =>
    r.entrant === player ? [{ ...r, number: i + 1 }] : [],
  );
}
