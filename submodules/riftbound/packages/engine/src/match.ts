import {
  matchesWordingRequest,
  validWordingRequest,
  type WordingRequest,
  type WordingAnswer,
} from "./watcher-wording.ts";
import {
  drawnGamePreparation,
  drawnBattlefieldPolicy,
  type MatchCompetition,
} from "./competition-policy.ts";
import {
  boardLayoutIssue,
  zoneLayoutIssue,
  type PhysicalZoneLayout,
  championSleeveMatches,
  type PhysicalBoardObservation,
  type ChampionSleeveEntry,
} from "./physical-cards.ts";
import type { MatchCoverage } from "./match-coverage.ts";
import { checkVictory, event } from "./runtime.ts";
import {
  championCandidates,
  placeMissingChampion,
  type ChampionSearch,
  type ChampionCandidate,
} from "./champion-presentation.ts";
import { remedyRoundCycleCompleted } from "./round-cycle.ts";
import {
  mismatchedDeckElements,
  openingPresentationIssue,
  type OpeningPresentation,
  type PresentedDeck,
} from "./deck-check.ts";
import { checkMatchInformationAnswer, type MatchInformationAnswer } from "./match-information.ts";
import type { EventLevel } from "./event-eligibility.ts";
import { domains, riftboundConstructedPolicy, type Power } from "@tcg/riftbound-types";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Action, DeckList, GameConfig, GameState, PlayerId, ResourcePool } from "./types.ts";
import { createGame, deckIssues, sideboardExchangeIssue } from "./setup.ts";
import { applyAction, applyTournamentRemedy, startPreparedRoundClock } from "./reducer.ts";
import { projectGame } from "./view.ts";
import { random } from "./random.ts";
import { decisionWindow, reverseDecision, rewindPaidAction } from "./decision-rewind.ts";
import type { DecisionWindow, DecisionAssessment } from "./decision-rewind.ts";

export type DeviceUse = "noteSheet" | "score" | "strategy" | "other";
type DeviceRulings = Partial<Record<DeviceUse, boolean>>;

/** Tournament 417. The host supplies any head-judge exceptions for the intended use. */
export function mayUseTournamentDevice(
  activity: "match" | "betweenMatches" | "limitedDeckbuilding" | "draft",
  level: EventLevel | undefined,
  use: DeviceUse,
  rulings?: DeviceRulings,
) {
  if (
    (activity === "limitedDeckbuilding" || activity === "draft") &&
    (use === "noteSheet" || use === "strategy")
  )
    return level === "casual" && rulings?.[use] === true;
  return (
    rulings?.[use] ??
    (activity !== "match" || (level === "casual" && (use === "noteSheet" || use === "score")))
  );
}

export interface MatchConfig {
  coverage?: MatchCoverage;
  players: readonly [DeckList, DeckList];
  seed: number;
  bestOf: 1 | 3 | 5;
  /** Head judge election for the altered initial setup under Tournament 406.1.h. */
  bestOfOneSideboarding?: boolean;
  /** Tournament Rules 406/407 override Core 488 after drawn games. */
  policy: "core" | "tournament";
  competition?: MatchCompetition;
  /** Tournament 406.1.g: both players are seated before the clock starts. */
  awaitingRoundStart?: boolean;
  /** Head judge election for this round under Tournament Rules 401.5. */
  openDecklists?: boolean;
  level?: EventLevel;
  deviceRulings?: DeviceRulings;
  outsideNotes?: Partial<Record<PlayerId, readonly string[]>>;
  format?: GameConfig["format"] | "unlimited";
  banList?: GameConfig["banList"];
  standardSets?: GameConfig["standardSets"];
  /** For example, the higher Swiss seed in a playoff; otherwise chosen randomly. */
  designatedPlayer?: PlayerId;
  /** Final Swiss ranks for a high-OPL playoff match (Tournament Rule 407.2.a). */
  highOplPlayoffRanks?: Record<PlayerId, number>;
}
export interface MatchGameResult {
  number: number;
  battlefields?: Record<PlayerId, string>;
  firstPlayer?: PlayerId;
  reason?: "gameLoss";
  winner?: PlayerId;
}
type DrawScope = "game" | "match";
type ObservedIssue = "gameError" | "policyViolation" | "missedTrigger" | "unsportingConduct";
type RulingAuthority = "floorJudge" | "appealsJudge" | "headJudge";
type StatementAssessment = "complete" | "incomplete" | "dishonest";
interface JudgeQuestion {
  question: string;
  answer?: string;
  assessment?: StatementAssessment;
}
interface JudgeCall {
  questions?: Partial<Record<PlayerId, JudgeQuestion[]>>;
  handInquiries?: Partial<Record<PlayerId, { cards?: string[] }>>;
  watcherWording?: WordingRequest & { requester: PlayerId; text?: string };
  sleeveInspectionOf?: PlayerId;
  requestedBreakMs?: number;
  videoRequestedBy?: PlayerId;
  id: number;
  caller: PlayerId | RulingAuthority;
  observedIssue?: ObservedIssue;
  appealedRuling?: number;
}
interface JudgeRuling extends JudgeCall {
  openingPresentation?: { gameNumber: number; player: PlayerId };
  oppositeRuneDeckSideRecommendedFor?: PlayerId;
  sleeveRuling?: "allowed" | "disallowSpecific" | "disallowGenerally";
  attendanceBreak?: { window: "beforeRoundClock" | "betweenGames"; durationMs: number };
  authority: RulingAuthority;
  durationMs: number;
  extensionMs: number;
}
type Tracker = "score" | "xp" | "energy" | Power;
interface TrackerAnnouncement {
  id: number;
  gameNumber: number;
  turn: number;
  speaker: PlayerId;
  subject: PlayerId;
  pool?: ResourcePool;
  tracker: Tracker;
  recorded: number;
  announced: number;
  response?: "acknowledged" | "judgeCalled";
  speakerAcceptedRecorded?: boolean;
  judgeCallId?: number;
}
interface ScoreCorrection {
  incidentId: string;
  gameNumber: number;
  incidentTurn: number;
  player: PlayerId;
  method: "hold" | "conquer";
  confirmedTotal: number | null;
}
type DrawCorrection = Pick<
  ScoreCorrection,
  "incidentId" | "gameNumber" | "incidentTurn" | "player"
> & {
  confirmedCount: number | null;
};
type RuneCorrection = Omit<DrawCorrection, "confirmedCount"> & { ready: number; exhausted: number };
type CorrectionRecord = { order?: number; outcome: "pending" | "applied" | "continued" };
/** A judge has established that these publicly announced steps repeat deterministically. */
interface LoopStep {
  player: PlayerId;
  action: Action;
}
interface LoopPoint {
  iterations: number;
  steps: number;
}
interface FiniteLoop {
  id: number;
  steps: LoopStep[];
  maintainers: PlayerId[];
  responders: PlayerId[];
  progress: LoopPoint;
  stop?: LoopPoint & { player: PlayerId; intervene: boolean };
}
export interface MatchState {
  coverage?: MatchCoverage;
  videoConsultations?: { gameNumber: number; callId?: number }[];
  physicalCorrections?: { id: string; deadline: "immediate" | "beforeNextRound" }[];
  championSearch?: ChampionSearch;
  championPresentations?: {
    gameNumber: number;
    player: PlayerId;
    restarted?: true;
    outcome: "restored" | "empty";
    penalty: "warning";
  }[];

  drawCorrections?: (DrawCorrection & CorrectionRecord)[];
  runeCorrections?: (RuneCorrection & CorrectionRecord)[];
  scoreChanges?: {
    gameNumber: number;
    turn: number;
    player: PlayerId;
    previous: number;
    total: number;
    acknowledgedBy: PlayerId[];
  }[];
  trackerAnnouncements?: TrackerAnnouncement[];
  scoreCorrections?: (ScoreCorrection & { previous: number; outcome: "corrected" | "continued" })[];
  deckCheckPlanId?: string;
  eventId?: string;
  eventRound?: number;
  eventRoundMode?: "swiss" | "elimination";
  lateArrivals?: { player: PlayerId; elapsedMs: number; extensionMs: number }[];
  eventSeats?: [string, string];
  eventOpeningNotices?: string[];
  afterOpeningMulligans?: boolean;
  deckChecks?: {
    durationMs: number;
    decks: { player: PlayerId; mismatches: (keyof DeckList)[] }[];
  }[];
  lastShownHands?: Partial<Record<PlayerId, string[]>>;
  informationAnswers?: {
    speaker: PlayerId;
    gameNumber: number;
    turn: number;
    statement: MatchInformationAnswer;
  }[];
  finiteLoop?: FiniteLoop;
  lastFiniteLoopId?: number;
  /** A loop maintainer may hand an otherwise empty main-phase window back to the active seat. */
  loopPriority?: PlayerId;
  forcedLoop?: { responding: PlayerId; firstDeclined: boolean };
  spectatorAlerts?: {
    reporter?: string;
    issue: string;
    requestedPause: boolean;
    gameNumber: number;
  }[];
  spectatorPauseRequested?: boolean;
  judgeCall?: JudgeCall;
  judgeRulings?: JudgeRuling[];
  drawOffer?: { id: number; player: PlayerId; scope: DrawScope };
  lastDrawOfferId?: number;
  matchNotes?: Partial<Record<PlayerId, string[]>>;
  noteInquiries?: Partial<Record<PlayerId, { explanation?: string }>>;
  matchConclusion?:
    | "lateArrival"
    | "absence"
    | "concession"
    | "agreedDraw"
    | "refusalToPlay"
    | "improperWinner"
    | "unsportingConduct"
    | "outsideAssistance"
    | "disqualification";
  /** Private, bounded most-recent-action checkpoint for Tournament 509. */
  decision?: DecisionWindow;
  overpayments?: {
    id: string;
    player: PlayerId;
    outcome: "rewound" | "continued";
    penalty: "warning" | "none";
  }[];
  schemaVersion: 1;
  rulesVersion: "2026-10-09";
  bestOf: 1 | 3 | 5;
  /** Head judge election for the altered initial setup under Tournament 406.1.h. */
  bestOfOneSideboarding?: boolean;
  policy: "core" | "tournament";
  competition?: MatchCompetition;
  /** Tournament 406.1.g: both players are seated before the clock starts. */
  awaitingRoundStart?: boolean;
  /** Head judge election for this round under Tournament Rules 401.5. */
  openDecklists?: boolean;
  level?: EventLevel;
  deviceRulings?: DeviceRulings;
  outsideNotes?: Partial<Record<PlayerId, readonly string[]>>;
  format?: GameConfig["format"];
  banList?: GameConfig["banList"];
  standardSets?: GameConfig["standardSets"];
  rng: number;
  registered: Record<PlayerId, DeckList>;
  decks: Record<PlayerId, DeckList>;
  wins: Record<PlayerId, number>;
  phase: "selectBattlefields" | "sideboarding" | "prepareGame" | "playing" | "finished";
  selected: Partial<Record<PlayerId, string>>;
  ready: Record<PlayerId, boolean>;
  chooser?: PlayerId;
  firstPlayer?: PlayerId;
  results: MatchGameResult[];
  game?: GameState;
  winner?: PlayerId;
  /** Event adjudication; never supplied by an ordinary player command. */
  roundEnd?: { mode: "swiss" | "elimination"; tiebreakGame?: boolean };
  sideboardingLocked?: boolean;
}
export type MatchAdjudication =
  | {
      type: "interveneAsJudge";
      authority: RulingAuthority;
      issue: ObservedIssue;
      timing: "anticipated" | "occurred";
    }
  | { type: "recordSpectatorAlert"; reporter?: string; issue: string; requestPause: boolean }
  | ({ type: "missingChosenChampion"; gameNumber: number; judgeCard?: string } & ChampionSearch)
  | ({ type: "correctMissedRunes" } & RuneCorrection)
  | ({ type: "correctMissedDraws" } & DrawCorrection)
  | ({ type: "correctMissedScore" } & ScoreCorrection)
  | {
      type: "checkPresentedDeck";
      decks: { player: PlayerId; observed: PresentedDeck }[];
      shuffledAndPresented: boolean;
      durationMs: number;
    }
  | ({ type: "changeDecision"; player: PlayerId } & DecisionAssessment)
  | {
      type: "rewindPaidAction";
      player: PlayerId;
      source: string;
      payment: readonly Extract<Action, { type: "rune" }>[];
    }
  | ({
      type: "overpayment";
      player: PlayerId;
      incidentId: string;
    } & (
      | { assessment: "changedResult" }
      | {
          assessment: "ordinary" | "advantageous";
          remedy:
            | { type: "cannotRewind" }
            | {
                type: "rewind";
                source: string;
                payment: readonly Extract<Action, { type: "rune" }>[];
              };
        }
    ))
  | {
      type: "resolveJudgeCall";
      watcherAnswer?: WordingAnswer;
      sleeveRuling?: JudgeRuling["sleeveRuling"];
      championSleeveEntry?: ChampionSleeveEntry;
      openingPresentation?: OpeningPresentation;
      boardInspection?: readonly PhysicalBoardObservation[];
      zoneLayout?: PhysicalZoneLayout;
      attendanceBreak?: NonNullable<JudgeRuling["attendanceBreak"]>;
      callId: number;
      authority: RulingAuthority;
      durationMs: number;
      extensionMs?: number;
    }
  | { type: "consultVideo"; authority: RulingAuthority; requestedBy: "judge" | PlayerId }
  | { type: "setDeviceRuling"; use: DeviceUse; allowed: boolean | null }
  | { type: "askJudgeQuestion"; callId: number; player: PlayerId; question: string }
  | {
      type: "assessJudgeAnswer";
      callId: number;
      player: PlayerId;
      questionNumber: number;
      assessment: StatementAssessment;
    }
  | { type: "requestHandDisclosure"; callId: number; player: PlayerId }
  | { type: "requestNoteExplanation"; player: PlayerId }
  | { type: "confirmFiniteLoop"; steps: LoopStep[]; maintainers: PlayerId[] }
  | { type: "withdrawFiniteLoop" }
  | { type: "confirmForcedLoop" | "withdrawForcedLoopRuling" }
  | { type: "drawGame" }
  | { type: "lateMatchLoss"; player: PlayerId }
  | { type: "absence"; player: PlayerId }
  | { type: "refusalToPlay"; player: PlayerId }
  | {
      type: "conductMatchLoss";
      player: PlayerId;
      reason: "improperWinner" | "disqualification" | "unsportingConduct" | "outsideAssistance";
    }
  | { type: "gameLoss"; loser: PlayerId }
  | { type: "restartGame" }
  | { type: "startRoundClock" }
  | { type: "roundTime"; mode: "swiss" | "elimination"; elapsedAfterRoundMs?: number };
export type MatchAction =
  | { type: "chooseLoopCount"; id: number; stop?: LoopPoint }
  | { type: "advanceFiniteLoop"; id: number }
  | { type: "breakFiniteLoop"; id: number; action: Action }
  | { type: "declineLoopIntervention" }
  | { type: "interveneInLoop"; action: Action }
  | { type: "selectMissingChampion"; option: number }
  | { type: "acknowledgeScoreChange"; id: number }
  | {
      type: "announceTracker";
      subject: PlayerId;
      tracker: Tracker;
      pool?: ResourcePool;
      value: number;
    }
  | {
      type: "respondToTracker";
      id: number;
      response: "acknowledgeRecorded" | "acceptRecorded" | "callJudge";
    }
  | { type: "answerJudgeQuestion"; callId: number; questionNumber: number; answer: string }
  | { type: "answerJudgeHandInquiry"; callId: number; cards: readonly string[] }
  | { type: "showHand"; cards?: readonly string[] }
  | { type: "answerGameQuestion"; statement: MatchInformationAnswer }
  | {
      type: "callJudge";
      watcherWording?: WordingRequest;
      inspectOpponentSleeves?: boolean;
      requestVideo?: boolean;
      requestedBreakMs?: number;
    }
  | { type: "appealRuling"; rulingId: number; requestVideo?: boolean }
  | { type: "writeMatchNote"; text: string; medium: "paper" | "electronic" }
  | { type: "explainMatchNotes"; text: string }
  | { type: "concedeMatch" }
  | { type: "offerDraw"; scope: DrawScope }
  | { type: "acceptDraw" | "dismissDraw"; offerId: number }
  | { type: "selectBattlefield"; cardId: string }
  | { type: "chooseFirstPlayer"; player: PlayerId }
  | { type: "sideboard"; champion: string; main: readonly string[]; sideboard: readonly string[] }
  | { type: "confirmPreparation" }
  | { type: "gameAction"; action: Action };
export type MatchActionResult =
  | { ok: true; state: MatchState }
  | { ok: false; state: MatchState; error: string };
class IllegalMatchAction extends Error {}
const players = ["p1", "p2"] as const;
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
function authorizedJudge(authority: RulingAuthority, level: EventLevel | undefined): boolean {
  return (
    authority === "floorJudge" ||
    authority === "headJudge" ||
    (authority === "appealsJudge" && (level === "competitive" || level === "professional"))
  );
}
function requireMatch(condition: unknown, message: string): asserts condition {
  if (!condition) throw new IllegalMatchAction(message);
}
function name(id: string) {
  return getGameplayCard(id).name;
}

/** Core 488: selection is by registered full name, including reuse limits. */
export function availableMatchBattlefields(state: MatchState, player: PlayerId): string[] {
  if (state.phase !== "selectBattlefields" && state.phase !== "sideboarding") return [];
  const last = state.results.at(-1);
  if (
    last &&
    !last.winner &&
    last.battlefields &&
    drawnBattlefieldPolicy(state.policy, state.competition).value === "immediate"
  )
    return [last.battlefields[player]];
  const fields = state.registered[player].battlefields;
  const appearances = (id: string) =>
    state.results.filter(
      (result) => result.battlefields && name(result.battlefields[player]) === name(id),
    );
  const canReuse =
    state.bestOf === 5 &&
    state.results.length >= 3 &&
    state.results.length <= 4 &&
    fields.every((id) => appearances(id).length > 0);
  return fields.filter((id) => {
    const history = appearances(id);
    if (state.policy === "tournament" && history.some((game) => game.reason === "gameLoss"))
      return false;
    // Draw reuse is independent of the special fourth/fifth-game permission.
    return !history.length || !history.at(-1)?.winner || (canReuse && history.length < 2);
  });
}
export function createMatch(config: MatchConfig): MatchState {
  requireMatch(Number.isInteger(config.seed), "Seed must be an integer");
  requireMatch([1, 3, 5].includes(config.bestOf), "Matches must be best of one, three or five");
  requireMatch(
    config.bestOf !== 1 || config.policy === "tournament",
    "Best of one uses tournament setup",
  );
  requireMatch(
    config.policy === "core" || config.policy === "tournament",
    "Choose a match rules policy",
  );
  requireMatch(
    !config.openDecklists || config.policy === "tournament",
    "Open decklists require tournament policy",
  );
  requireMatch(
    config.bestOfOneSideboarding === undefined ||
      (config.bestOf === 1 && typeof config.bestOfOneSideboarding === "boolean"),
    "The altered opening applies only to best of one",
  );
  if (config.coverage)
    requireMatch(
      config.policy === "tournament" &&
        typeof config.coverage.playerAppearanceRequired === "boolean",
      "Choose tournament camera coverage",
    );
  requireMatch(
    !config.awaitingRoundStart || config.policy === "tournament",
    "Round timing requires tournament policy",
  );
  if (config.competition) {
    const { eventId, drawnBattlefieldAddendum: addendum } = config.competition;
    requireMatch(
      config.policy === "tournament" && eventId.trim(),
      "Competition policy requires a tournament event",
    );
    const { drawnStarterAddendum: starter, drawnSideboardingAddendum: sideboard } =
      config.competition;
    for (const clause of [addendum, starter, sideboard]) {
      if (clause)
        requireMatch(
          clause.eventId === eventId && clause.document.trim() && clause.revision.trim(),
          "Choose a versioned addendum for this event",
        );
    }
    requireMatch(
      !addendum || ["immediate", "deferred"].includes(addendum.value),
      "Invalid battlefield reuse rule",
    );
    requireMatch(
      !starter || ["retain", "random"].includes(starter.value),
      "Invalid starting player rule",
    );
    requireMatch(!sideboard || typeof sideboard.value === "boolean", "Invalid sideboard rule");
  }
  const registrationFormat =
    config.format ?? (config.policy === "tournament" ? "standard" : undefined);
  const format = registrationFormat === "unlimited" ? undefined : registrationFormat;
  const banList = config.banList ?? riftboundConstructedPolicy.updatedAt;
  for (const deck of config.players) {
    const issues = deckIssues(deck, true, format, banList, config.standardSets);
    requireMatch(!issues.length, issues.join("; "));
  }
  const registered = {
    p1: structuredClone(config.players[0]),
    p2: structuredClone(config.players[1]),
  };
  const state: MatchState = {
    schemaVersion: 1,
    rulesVersion: "2026-10-09",
    bestOf: config.bestOf,
    ...(config.bestOf === 1 && { bestOfOneSideboarding: config.bestOfOneSideboarding ?? false }),
    policy: config.policy,
    ...(config.awaitingRoundStart && { awaitingRoundStart: true }),
    ...(config.competition && { competition: structuredClone(config.competition) }),
    ...(config.coverage && { coverage: { ...config.coverage } }),
    ...(config.level && { level: config.level }),
    ...(config.deviceRulings && { deviceRulings: { ...config.deviceRulings } }),
    ...(config.outsideNotes && { outsideNotes: structuredClone(config.outsideNotes) }),
    ...(config.openDecklists ? { openDecklists: true } : {}),
    format,
    ...(format ? { banList } : {}),
    ...(config.standardSets ? { standardSets: [...config.standardSets] } : {}),
    rng: config.seed >>> 0 || 0x9e3779b9,
    registered,
    decks: structuredClone(registered),
    wins: { p1: 0, p2: 0 },
    phase: "selectBattlefields",
    selected: {},
    ready: { p1: false, p2: false },
    results: [],
  };
  const ranks = config.highOplPlayoffRanks;
  if (ranks) {
    requireMatch(state.policy === "tournament", "Playoff ranks require tournament policy");
    requireMatch(
      players.every((player) => Number.isSafeInteger(ranks[player]) && ranks[player] > 0) &&
        ranks.p1 !== ranks.p2,
      "Provide distinct positive Swiss ranks",
    );
    state.chooser = ranks.p1 < ranks.p2 ? "p1" : "p2";
    requireMatch(
      config.designatedPlayer === undefined || config.designatedPlayer === state.chooser,
      "The higher Swiss seed must choose in a high-OPL playoff",
    );
  } else if (state.policy === "tournament") {
    state.chooser = config.designatedPlayer;
    if (!state.chooser && !state.bestOfOneSideboarding)
      state.chooser = random(state) < 0.5 ? "p1" : "p2";
  } else requireMatch(!config.designatedPlayer, "Core match starters are determined randomly");
  if (state.bestOf === 1) {
    for (const player of players) {
      const fields = state.registered[player].battlefields;
      state.selected[player] = fields[Math.floor(random(state) * fields.length)];
    }
    // 406.1.h.2–3: both random fields precede the designated-player roll.
    state.chooser ??= random(state) < 0.5 ? "p1" : "p2";
    state.phase = "prepareGame";
  }
  return state;
}
function startGame(state: MatchState): void {
  if (!state.ready.p1 || !state.ready.p2 || !state.firstPlayer) return;
  state.decision = undefined;
  delete state.lastShownHands;
  const fields = players.map((p) => state.selected[p]);
  const a = fields[0],
    b = fields[1];
  requireMatch(a && b, "Both players must select a battlefield");
  random(state);
  delete state.afterOpeningMulligans;
  state.game = createGame({
    players: [state.decks.p1, state.decks.p2],
    seed: state.rng,
    firstPlayer: state.firstPlayer,
    format: state.format,
    banList: state.banList ?? "2026-09-18",
    standardSets: state.standardSets,
    battlefields: [a, b],
  });
  if (state.awaitingRoundStart) state.game.awaitingRoundStart = true;
  if (state.roundEnd)
    state.game.roundEnd = {
      totalTurns: state.roundEnd.tiebreakGame ? 6 : 4,
      remainingTurns: state.roundEnd.tiebreakGame ? 6 : 4,
      suddenDeathOnTie: state.roundEnd.mode === "elimination" && state.wins.p1 === state.wins.p2,
    };
  state.phase = "playing";
}
function endMatchByAgreementOrConcession(
  state: MatchState,
  reason: NonNullable<MatchState["matchConclusion"]>,
  winner?: PlayerId,
): void {
  if (state.phase === "playing") state.game = undefined;
  if (state.phase === "selectBattlefields") state.selected = {};
  state.phase = "finished";
  state.winner = winner;
  state.matchConclusion = reason;
  delete state.spectatorPauseRequested;
  delete state.loopPriority;
  delete state.finiteLoop;
  delete state.forcedLoop;
  delete state.championSearch;
  closePendingCorrections(state);
  state.drawOffer = undefined;
  state.decision = undefined;
}
function closeByGameWins(state: MatchState): void {
  state.drawOffer = undefined;
  state.winner =
    state.wins.p1 === state.wins.p2 ? undefined : state.wins.p1 > state.wins.p2 ? "p1" : "p2";
  state.phase = "finished";
}
function pendingCorrections(state: MatchState) {
  return [...(state.drawCorrections ?? []), ...(state.runeCorrections ?? [])]
    .filter((record) => record.outcome === "pending")
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}
function restorePendingCorrections(state: MatchState) {
  for (const report of pendingCorrections(state)) {
    const game = state.game;
    if (!game || game.winner || game.prompt || game.suspendedAction) break;
    const result = applyTournamentRemedy(
      game,
      report.player,
      "confirmedCount" in report
        ? { type: "restoreMissedDraws", count: report.confirmedCount! }
        : { type: "restoreMissedRunes", ready: report.ready, exhausted: report.exhausted },
    );
    requireMatch(result.ok, result.ok ? "" : result.error);
    state.game = result.state;
    report.outcome = "applied";
    delete state.decision;
  }
}
function closePendingCorrections(state: MatchState) {
  for (const report of pendingCorrections(state)) report.outcome = "continued";
}
function finishChampionSearch(
  state: MatchState,
  search: ChampionSearch,
  candidate?: ChampionCandidate,
) {
  const game = state.game!;
  const needsDraw = placeMissingChampion(game, search, candidate);
  delete state.championSearch;
  delete state.decision;
  (state.championPresentations ??= []).push({
    gameNumber: state.results.length + 1,
    player: search.player,
    outcome: candidate ? "restored" : "empty",
    penalty: "warning",
  });
  if (needsDraw) {
    const result = applyTournamentRemedy(game, search.player, {
      type: "restoreMissedDraws",
      count: 1,
    });
    requireMatch(result.ok, result.ok ? "" : result.error);
    state.game = result.state;
    if (result.state.winner) finishGame(state, result.state.winner);
  }
}
function finishGame(state: MatchState, winner?: PlayerId, penalty = false): void {
  delete state.spectatorPauseRequested;
  delete state.loopPriority;
  delete state.finiteLoop;
  delete state.forcedLoop;
  delete state.championSearch;
  closePendingCorrections(state);
  state.drawOffer = undefined;
  state.decision = undefined;
  const a = state.selected.p1,
    b = state.selected.p2;
  requireMatch(penalty || (state.firstPlayer && a && b), "No match game has started");
  state.results.push({
    number: state.results.length + 1,
    ...(a && b ? { battlefields: { p1: a, p2: b } } : {}),
    firstPlayer: state.firstPlayer,
    winner,
    ...(penalty ? { reason: "gameLoss" as const } : {}),
  });
  if (winner) {
    state.wins[winner]++;
    if (state.wins[winner] === (state.bestOf + 1) / 2) {
      state.winner = winner;
      state.phase = "finished";
      return;
    }
  }
  if (state.roundEnd && (state.roundEnd.mode === "swiss" || state.wins.p1 !== state.wins.p2)) {
    closeByGameWins(state);
    return;
  }
  state.phase = "selectBattlefields";
  state.chooser = state.policy === "tournament" && winner ? other(winner) : undefined;
  const drawPolicy =
    !winner && state.policy === "tournament" ? drawnGamePreparation(state.competition) : undefined;
  if (winner || state.policy === "core" || drawPolicy?.starter === "random")
    state.firstPlayer = undefined;
  state.selected = {};
  state.ready = { p1: false, p2: false };
  state.sideboardingLocked = penalty && state.results.length === 1 && !state.game;
  if ((winner || drawPolicy?.sideboarding) && !state.sideboardingLocked)
    state.phase = "sideboarding";
  if (state.roundEnd) state.roundEnd.tiebreakGame = true;
}
function drawCurrentGame(state: MatchState): void {
  requireMatch(
    state.phase === "playing" && state.game && !state.game.winner,
    "No unresolved game is in progress",
  );
  state.game.phase = "finished";
  state.game.prompt = undefined;
  finishGame(state);
}
function resolveTimedGame(state: MatchState): void {
  const game = state.game;
  if (!game || !game.roundEnd?.reached) return;
  const difference = game.players.p1.points - game.players.p2.points;
  const threshold = state.roundEnd?.mode === "elimination" ? 1 : 2;
  const winner = Math.abs(difference) >= threshold ? (difference > 0 ? "p1" : "p2") : undefined;
  game.winner = winner;
  game.phase = "finished";
  game.prompt = undefined;
  finishGame(state, winner);
}
function action(state: MatchState, player: PlayerId, command: MatchAction): void {
  requireMatch(players.includes(player), "Unknown player");
  if (command.type === "acknowledgeScoreChange") {
    const change = Number.isSafeInteger(command.id) && state.scoreChanges?.[command.id - 1];
    requireMatch(
      change && !change.acknowledgedBy.includes(player),
      "Choose an unacknowledged score change",
    );
    change.acknowledgedBy.push(player);
    return;
  }
  requireMatch(state.phase !== "finished", "The match is finished");
  if (command.type === "callJudge" || command.type === "appealRuling") {
    requireMatch(state.policy === "tournament", "Judge calls require tournament policy");
    requireMatch(!state.judgeCall, "A judge call is already open");
    const rulings = state.judgeRulings ?? [];
    const call = { id: rulings.length + 1, caller: player };
    delete state.spectatorPauseRequested;
    if (command.type === "appealRuling") {
      const ruling = rulings.find((r) => r.id === command.rulingId);
      requireMatch(ruling, "A full ruling is required before appeal");
      requireMatch(
        ruling.authority === "floorJudge" && !rulings.some((r) => r.appealedRuling === ruling.id),
        "The ruling is final",
      );
      state.judgeCall = {
        ...call,
        appealedRuling: ruling.id,
        ...(ruling.watcherWording && {
          watcherWording: {
            cardName: ruling.watcherWording.cardName,
            language: ruling.watcherWording.language,
            requester: ruling.watcherWording.requester,
          },
        }),
        ...(ruling.sleeveInspectionOf && { sleeveInspectionOf: ruling.sleeveInspectionOf }),
        ...((ruling.videoRequestedBy || command.requestVideo) && {
          videoRequestedBy: ruling.videoRequestedBy ?? player,
        }),
      };
    } else {
      const request = command.watcherWording;
      if (request !== undefined)
        requireMatch(validWordingRequest(request), "Name the card and your preferred language");
      if (command.requestedBreakMs !== undefined)
        requireMatch(
          state.phase !== "playing" &&
            Number.isSafeInteger(command.requestedBreakMs) &&
            command.requestedBreakMs > 0 &&
            command.requestedBreakMs <= 600_000,
          "Request up to ten minutes before play or between games",
        );
      state.judgeCall = {
        ...call,
        ...(request && {
          watcherWording: {
            cardName: request.cardName.trim(),
            language: request.language.trim(),
            requester: player,
          },
        }),
        ...(command.inspectOpponentSleeves && {
          sleeveInspectionOf: player === "p1" ? "p2" : "p1",
        }),
        ...(command.requestedBreakMs && { requestedBreakMs: command.requestedBreakMs }),
        ...(command.requestVideo && { videoRequestedBy: player }),
      };
    }
    return;
  }
  if (command.type === "announceTracker" || command.type === "respondToTracker") {
    const game = state.game;
    requireMatch(
      state.policy === "tournament" && state.phase === "playing" && game,
      "Tracking announcements require an active tournament game",
    );
    const records = (state.trackerAnnouncements ??= []);
    if (command.type === "announceTracker") {
      requireMatch(
        players.includes(command.subject) &&
          Number.isSafeInteger(command.value) &&
          command.value >= 0,
        "Choose a player and a nonnegative tracker value",
      );
      const subject = game.players[command.subject];
      const tracker = command.tracker;
      requireMatch(
        ["score", "xp", "energy", "universal", ...domains].includes(tracker),
        "Unknown tracker",
      );
      const pool = command.pool ?? "general";
      let recorded: number;
      if (tracker === "xp" || tracker === "score") {
        requireMatch(pool === "general", "Choose a resource tracker for a restricted pool");
        recorded = tracker === "xp" ? (subject.xp ?? 0) : subject.points;
      } else if (tracker === "energy") {
        const amounts = {
          general: subject.energy,
          spell: subject.spellEnergy,
          unit: subject.unitEnergy,
          showdown: subject.showdownEnergy,
        };
        requireMatch(
          pool === "general" || pool === "spell" || pool === "unit" || pool === "showdown",
          "Unknown Energy pool",
        );
        recorded = amounts[pool] ?? 0;
      } else {
        const amounts = {
          general: subject.power,
          spell: subject.spellPower,
          gear: subject.gearPower,
          permanentPlay: subject.permanentPlayPower,
        };
        requireMatch(
          pool === "general" || pool === "spell" || pool === "gear" || pool === "permanentPlay",
          "Unknown Power pool",
        );
        recorded = amounts[pool]?.[tracker] ?? 0;
      }
      records.push({
        id: records.length + 1,
        gameNumber: state.results.length + 1,
        turn: game.turn,
        speaker: player,
        subject: command.subject,
        tracker,
        ...(pool !== "general" && { pool }),
        recorded,
        announced: command.value,
      });
    } else {
      const entry = records.find((record) => record.id === command.id);
      requireMatch(
        entry && !entry.response && entry.gameNumber === state.results.length + 1,
        "Choose an open announcement from this game",
      );
      requireMatch(
        command.response === "acknowledgeRecorded" ||
          command.response === "acceptRecorded" ||
          command.response === "callJudge",
        "Choose a tracking response",
      );
      if (command.response === "callJudge") {
        if (!state.judgeCall) action(state, player, { type: "callJudge" });
        entry.judgeCallId = state.judgeCall?.id;
        entry.response = "judgeCalled";
      } else if (command.response === "acceptRecorded") {
        requireMatch(
          entry.speaker === player &&
            entry.announced !== entry.recorded &&
            !entry.speakerAcceptedRecorded,
          "Only the reporter can reconcile their differing count",
        );
        entry.speakerAcceptedRecorded = true;
      } else {
        requireMatch(entry.speaker !== player, "The other player must acknowledge");
        // An opponent cannot dismiss a disagreement on the reporting player's behalf.
        requireMatch(
          entry.announced === entry.recorded || entry.speakerAcceptedRecorded,
          "Resolve the discrepancy or call a judge",
        );
        entry.response = "acknowledged";
      }
    }
    return;
  }
  if (command.type === "answerJudgeQuestion") {
    const call = state.judgeCall;
    const question = call?.questions?.[player]?.[command.questionNumber - 1];
    requireMatch(
      call &&
        call.id === command.callId &&
        Number.isSafeInteger(command.questionNumber) &&
        question &&
        question.answer === undefined,
      "Choose an unanswered question from your open judge call",
    );
    requireMatch(
      typeof command.answer === "string" && command.answer.trim(),
      "Provide an answer to the judge",
    );
    question.answer = command.answer;
    return;
  }
  if (command.type === "answerJudgeHandInquiry") {
    const call = state.judgeCall;
    const inquiry = call?.handInquiries?.[player];
    requireMatch(
      call?.id === command.callId &&
        inquiry &&
        !inquiry.cards &&
        state.game &&
        state.phase === "playing",
      "No unanswered hand inquiry for this player and call",
    );
    const hand = state.game.players[player].hand;
    requireMatch(
      Array.isArray(command.cards) &&
        command.cards.length === hand.length &&
        hand.every((id) => command.cards.includes(id)),
      "Give the official the complete current hand",
    );
    inquiry.cards = hand.map((id) => state.game!.cards[id].cardId);
    return;
  }
  if (command.type === "showHand") {
    requireMatch(state.phase === "playing" && state.game, "No active hand");
    const game = state.game;
    const hand = game.players[player].hand;
    const cards = command.cards ?? hand;
    requireMatch(
      Array.isArray(cards) &&
        (!command.cards || cards.length > 0) &&
        new Set(cards).size === cards.length &&
        cards.every((id) => hand.includes(id)),
      "Choose distinct cards in your own hand",
    );
    (state.lastShownHands ??= {})[player] = cards.map((id) => game.cards[id].cardId);
    return;
  }
  if (command.type === "answerGameQuestion") {
    requireMatch(
      state.policy === "tournament" && state.phase === "playing" && state.game,
      "A tournament game is required",
    );
    requireMatch(
      command.statement && typeof command.statement === "object",
      "Choose an information subject",
    );
    const error = checkMatchInformationAnswer(state.game, command.statement);
    requireMatch(!error, error ?? "");
    const { statement } = command;
    const { subject, answer } = statement;
    const recorded =
      subject === "ownHandContains"
        ? { subject, answer, cardName: statement.cardName }
        : subject === "publiclyRecycled"
          ? { subject, answer, instance: statement.instance }
          : { subject, answer, player: statement.player };
    (state.informationAnswers ??= []).push({
      speaker: player,
      gameNumber: state.results.length + 1,
      turn: state.game.turn,
      statement: recorded,
    });
    return;
  }
  if (command.type === "writeMatchNote" || command.type === "explainMatchNotes") {
    requireMatch(state.policy === "tournament", "Tournament note sheet required");
    requireMatch(typeof command.text === "string" && command.text.trim(), "Provide note text");
    if (command.type === "writeMatchNote") {
      requireMatch(
        command.medium === "paper" ||
          (command.medium === "electronic" &&
            mayUseTournamentDevice("match", state.level, "noteSheet", state.deviceRulings)),
        "Electronic notes are unavailable at this match",
      );
      ((state.matchNotes ??= {})[player] ??= []).push(command.text);
    } else {
      const inquiry = state.noteInquiries?.[player];
      requireMatch(inquiry && inquiry.explanation === undefined, "No judge explanation request");
      inquiry.explanation = command.text;
    }
    return;
  }
  if (command.type === "concedeMatch") {
    endMatchByAgreementOrConcession(state, "concession", other(player));
    return;
  }
  if (command.type === "offerDraw") {
    requireMatch(!state.drawOffer, "A draw offer is already pending");
    requireMatch(
      command.scope === "match" || (command.scope === "game" && state.phase === "playing"),
      "Choose an active game or match",
    );
    const id = (state.lastDrawOfferId ?? 0) + 1;
    state.lastDrawOfferId = id;
    state.drawOffer = { id, player, scope: command.scope };
    return;
  }
  if (command.type === "acceptDraw" || command.type === "dismissDraw") {
    const offer = state.drawOffer;
    requireMatch(offer && command.offerId === offer.id, "This draw offer is no longer pending");
    if (command.type === "dismissDraw") state.drawOffer = undefined;
    else {
      requireMatch(offer.player !== player, "Only the opponent may accept a draw offer");
      if (offer.scope === "game") drawCurrentGame(state);
      else endMatchByAgreementOrConcession(state, "agreedDraw");
    }
    return;
  }
  requireMatch(
    !state.physicalCorrections?.some((c) => c.deadline === "immediate") ||
      (command.type === "gameAction" && command.action.type === "concede"),
    "Complete the immediate physical card correction before play",
  );
  if (command.type === "selectMissingChampion") {
    const search = state.championSearch;
    requireMatch(
      state.phase === "playing" && state.game && search && search.player === player,
      "No champion search for this player",
    );
    const candidates = championCandidates(state.game, search, state.decks[player], true);
    requireMatch(
      Number.isSafeInteger(command.option) && candidates[command.option],
      "Select an eligible champion",
    );
    finishChampionSearch(state, search, candidates[command.option]);
    return;
  }
  requireMatch(
    !state.championSearch || (command.type === "gameAction" && command.action.type === "concede"),
    "Complete the champion search first",
  );
  requireMatch(
    !state.judgeCall || (command.type === "gameAction" && command.action.type === "concede"),
    "Play is paused for a judge call",
  );
  if (
    command.type === "chooseLoopCount" ||
    command.type === "advanceFiniteLoop" ||
    command.type === "breakFiniteLoop"
  ) {
    const loop = state.finiteLoop;
    requireMatch(loop && loop.id === command.id, "No matching finite loop");
    if (command.type === "chooseLoopCount") {
      requireMatch(loop.responders[0] === player, "Wait for your loop decision");
      const maintaining = loop.maintainers.includes(player);
      const point = command.stop;
      requireMatch(!maintaining || point, "A maintaining player must choose an iteration count");
      if (point) {
        requireMatch(
          Number.isSafeInteger(point.iterations) &&
            point.iterations >= 0 &&
            Number.isSafeInteger(point.steps) &&
            point.steps >= 0 &&
            point.steps < loop.steps.length &&
            (!maintaining || point.steps === 0),
          "Choose a valid point in the loop",
        );
        const prior = loop.stop;
        const earlier =
          !prior ||
          point.iterations < prior.iterations ||
          (point.iterations === prior.iterations && point.steps < prior.steps);
        if (
          earlier ||
          (!maintaining &&
            prior &&
            point.iterations === prior.iterations &&
            point.steps === prior.steps)
        )
          loop.stop = { ...point, player, intervene: !maintaining };
      }
      loop.responders.shift();
      return;
    }
    const stop = loop.stop;
    requireMatch(stop && !loop.responders.length, "Both seats must answer first");
    const reached = () =>
      loop.progress.iterations === stop.iterations && loop.progress.steps === stop.steps;
    if (command.type === "breakFiniteLoop") {
      requireMatch(
        reached() && stop.intervene && player === stop.player && command.action.type !== "pass",
        "Take the committed intervention at its agreed point",
      );
      delete state.finiteLoop;
      action(state, player, { type: "gameAction", action: command.action });
      return;
    }
    requireMatch(!reached() || !stop.intervene, "The intervening player must act");
    // Bounded work per command also makes very large finite proposals resumable.
    delete state.finiteLoop;
    for (let budget = 32; budget > 0 && !reached(); budget--) {
      const step = loop.steps[loop.progress.steps];
      const before = state.game;
      const gameNumber = state.results.length + 1;
      action(state, step.player, { type: "gameAction", action: step.action });
      if (before) recordScoreChanges(state, before, gameNumber);
      if (state.phase !== "playing") return;
      if (++loop.progress.steps === loop.steps.length) {
        loop.progress.steps = 0;
        loop.progress.iterations++;
      }
    }
    if (!reached() || stop.intervene) state.finiteLoop = loop;
    else if (state.game && !state.game.prompt && state.game.priority !== stop.player) {
      state.game.priority = stop.player;
      if (!state.game.chain.length && !state.game.showdown && state.game.turnPlayer !== stop.player)
        state.loopPriority = stop.player;
    }
    return;
  }
  requireMatch(
    !state.finiteLoop || (command.type === "gameAction" && command.action.type === "concede"),
    "Complete the agreed loop procedure first",
  );
  if (command.type === "declineLoopIntervention" || command.type === "interveneInLoop") {
    const loop = state.forcedLoop;
    requireMatch(loop?.responding === player, "This seat has no pending loop decision");
    if (command.type === "declineLoopIntervention") {
      if (loop.firstDeclined) drawCurrentGame(state);
      else state.forcedLoop = { responding: other(player), firstDeclined: true };
      return;
    }
    requireMatch(command.action.type !== "pass", "Choose an action to interrupt the loop");
    delete state.forcedLoop;
    action(state, player, { type: "gameAction", action: command.action });
    return;
  }
  requireMatch(
    !state.forcedLoop || (command.type === "gameAction" && command.action.type === "concede"),
    "Answer the pending loop decision first",
  );
  if (command.type === "gameAction") {
    delete state.spectatorPauseRequested;
    requireMatch(state.phase === "playing" && state.game, "No game is in progress");
    if (
      state.loopPriority === player &&
      command.action.type === "pass" &&
      !state.game.prompt &&
      !state.game.chain.length &&
      !state.game.showdown &&
      state.game.priority === player
    ) {
      state.game.priority = state.game.turnPlayer;
      delete state.loopPriority;
      delete state.decision;
      return;
    }
    const result = applyAction(state.game, player, command.action);
    requireMatch(result.ok, result.ok ? "" : result.error);
    state.decision = decisionWindow(
      state.game,
      result.state,
      player,
      command.action,
      state.decision,
    );
    if (
      !state.results.length &&
      command.action.type === "mulligan" &&
      result.state.mulligans.length === 2
    )
      state.afterOpeningMulligans = true;
    else delete state.afterOpeningMulligans;
    state.game = result.state;
    if (state.loopPriority !== state.game.priority || state.game.chain.length)
      delete state.loopPriority;
    restorePendingCorrections(state);
    if (state.game.winner) finishGame(state, state.game.winner);
    else resolveTimedGame(state);
    return;
  }
  if (command.type === "selectBattlefield") {
    requireMatch(state.phase === "selectBattlefields", "Battlefield selections are closed");
    requireMatch(!state.selected[player], "Your battlefield selection is committed");
    const available = availableMatchBattlefields(state, player);
    requireMatch(
      available.length,
      "No registered battlefield is eligible for this game under the match reuse rules",
    );
    requireMatch(available.includes(command.cardId), "Battlefield is not available for this game");
    state.selected[player] = command.cardId;
    if (state.selected.p1 && state.selected.p2) {
      state.phase = "prepareGame";
      if (!state.firstPlayer && !state.chooser)
        state.firstPlayer = random(state) < 0.5 ? "p1" : "p2";
    }
    return;
  }
  requireMatch(
    state.phase === "prepareGame" || state.phase === "sideboarding",
    "Finish battlefield selection first",
  );
  requireMatch(!state.ready[player], "Your preparation is already committed");
  switch (command.type) {
    case "chooseFirstPlayer":
      requireMatch(
        state.phase === "prepareGame" && state.chooser === player && !state.firstPlayer,
        "Only the designated player may choose the starter",
      );
      state.firstPlayer = command.player;
      // Older saved best-of-one matches always used the altered opening.
      if (state.bestOf === 1 && state.bestOfOneSideboarding !== false && !state.results.length)
        state.phase = "sideboarding";
      break;
    case "sideboard": {
      const last = state.results.at(-1);
      requireMatch(last || state.bestOf === 1, "Sideboarding is not allowed before the first game");
      requireMatch(
        !state.sideboardingLocked,
        "Sideboarding is not allowed after a skipped first game",
      );
      requireMatch(
        !last ||
          state.policy !== "tournament" ||
          last.winner ||
          drawnGamePreparation(state.competition).sideboarding,
        "Sideboarding is not allowed after a drawn game",
      );
      requireMatch(
        state.phase === "sideboarding",
        "Finish sideboarding before battlefield selection",
      );
      requireMatch(
        !state.deckChecks?.some((check) => check.decks.some((deck) => deck.player === player)) ||
          state.results.length > 0,
        "The inspected deck has already been presented",
      );
      const old = state.decks[player],
        next = {
          ...old,
          champion: command.champion,
          main: [...command.main],
          sideboard: [...command.sideboard],
        };
      const exchangeIssue = sideboardExchangeIssue(state.registered[player], next);
      if (exchangeIssue) throw new IllegalMatchAction(exchangeIssue);
      const issues = deckIssues(
        next,
        true,
        state.format,
        state.banList ?? "2026-09-18",
        state.standardSets,
      );
      requireMatch(!issues.length, issues.join("; "));
      state.decks[player] = next;
      break;
    }
    case "confirmPreparation":
      if (state.phase === "sideboarding" && (state.bestOf !== 1 || state.results.length > 0)) {
        state.ready[player] = true;
        if (state.ready.p1 && state.ready.p2) {
          state.phase = "selectBattlefields";
          state.ready = { p1: false, p2: false };
        }
        break;
      }
      requireMatch(state.firstPlayer, "The starting player must be chosen before confirmation");
      state.ready[player] = true;
      startGame(state);
      break;
    default:
      throw new IllegalMatchAction("Unknown match action");
  }
}
function recordScoreChanges(state: MatchState, before: GameState, gameNumber: number) {
  if (state.game && state.game.phase !== "mulligan") {
    for (const player of players) {
      const previous = before.players[player].points;
      const total = state.game.players[player].points;
      if (total !== previous)
        (state.scoreChanges ??= []).push({
          gameNumber,
          turn: state.game.turn,
          player,
          previous,
          total,
          acknowledgedBy: [],
        });
    }
  }
}
function successfulMatchAction(
  state: MatchState,
  before: MatchState,
  scoresRecorded = false,
): MatchActionResult {
  if (
    !scoresRecorded &&
    before.policy === "tournament" &&
    before.phase === "playing" &&
    before.game
  )
    recordScoreChanges(state, before.game, before.results.length + 1);
  if (state.phase === "finished") {
    delete state.judgeCall;
    delete state.spectatorPauseRequested;
    delete state.finiteLoop;
    delete state.forcedLoop;
  }
  return { ok: true, state };
}
/** Player commands are atomic. The duel reducer supplies natural game winners. */
export function applyMatchAction(
  state: MatchState,
  player: PlayerId,
  command: MatchAction,
): MatchActionResult {
  const next = structuredClone(state);
  try {
    action(next, player, command);
    return successfulMatchAction(next, state, command.type === "advanceFiniteLoop");
  } catch (error) {
    if (!(error instanceof IllegalMatchAction)) throw error;
    return { ok: false, state, error: error.message };
  }
}
/** External time announcements must survive replay of a pending replacement.
 * Replaying an action that already began the current turn will cross that same
 * boundary again, so offset its checkpoint rather than counting that turn twice.
 */
function announceCountdown(game: GameState, turns: number, suddenDeathOnTie: boolean): void {
  const currentTurn = game.turn;
  let checkpoint: GameState | undefined = game;
  while (checkpoint) {
    checkpoint.roundEnd = {
      totalTurns: turns,
      remainingTurns: turns + currentTurn - checkpoint.turn,
      suddenDeathOnTie,
    };
    checkpoint = checkpoint.suspendedAction?.checkpoint;
  }
}
/** Trusted event boundary. The hosting service must authorize judge/clock decisions. */
export function adjudicateMatch(state: MatchState, command: MatchAdjudication): MatchActionResult {
  const next = structuredClone(state);
  try {
    requireMatch(next.phase !== "finished", "The match is finished");
    if (next.championSearch)
      requireMatch(
        [
          "resolveJudgeCall",
          "recordSpectatorAlert",
          "interveneAsJudge",
          "consultVideo",
          "gameLoss",
          "restartGame",
          "drawGame",
          "refusalToPlay",
          "conductMatchLoss",
          "roundTime",
        ].includes(command.type),
        "Complete the champion search first",
      );
    switch (command.type) {
      case "recordSpectatorAlert": {
        requireMatch(
          next.policy === "tournament" &&
            typeof command.issue === "string" &&
            command.issue.trim() &&
            typeof command.requestPause === "boolean",
          "Report a potential issue to a judge",
        );
        requireMatch(
          !command.requestPause || next.level === "casual" || next.level === "competitive",
          "Spectators may only alert the judge at Professional OPL",
        );
        if (command.reporter !== undefined)
          requireMatch(
            typeof command.reporter === "string" && command.reporter.trim(),
            "Identify the reporting observer",
          );
        (next.spectatorAlerts ??= []).push({
          ...(command.reporter !== undefined && { reporter: command.reporter }),
          issue: command.issue.trim(),
          requestedPause: command.requestPause,
          gameNumber: next.results.length + 1,
        });
        if (command.requestPause && !next.judgeCall) next.spectatorPauseRequested = true;
        break;
      }
      case "interveneAsJudge": {
        requireMatch(
          next.policy === "tournament" && !next.judgeCall,
          "Choose a tournament match without an open judge call",
        );
        requireMatch(authorizedJudge(command.authority, next.level), "Choose an authorized judge");
        requireMatch(
          command.issue !== "missedTrigger",
          "A missed trigger alone does not initiate a judge pause",
        );
        requireMatch(
          (command.timing === "anticipated" || command.timing === "occurred") &&
            (command.issue === "unsportingConduct" ||
              (command.timing === "occurred" &&
                (command.issue === "gameError" || command.issue === "policyViolation"))),
          "Intervene after the violation occurs or for a situation involving unsporting conduct",
        );
        next.judgeCall = {
          id: (next.judgeRulings?.length ?? 0) + 1,
          caller: command.authority,
          observedIssue: command.issue,
        };
        delete next.spectatorPauseRequested;
        break;
      }
      case "missingChosenChampion": {
        const game = next.game;
        const { player, knownTop, knownBottom } = command;
        requireMatch(
          next.policy === "tournament" &&
            next.phase === "playing" &&
            game &&
            command.gameNumber === next.results.length + 1 &&
            players.includes(player),
          "Choose the active tournament game",
        );
        requireMatch(
          !next.championSearch &&
            !game.players[player].chosenChampion &&
            !Object.values(game.cards).some((c) => c.owner === player && c.zone === "champion") &&
            !next.championPresentations?.some(
              (r) => !r.restarted && r.gameNumber === command.gameNumber && r.player === player,
            ),
          "The missing champion was already accounted for",
        );
        requireMatch(
          Number.isSafeInteger(knownTop) &&
            Number.isSafeInteger(knownBottom) &&
            knownTop >= 0 &&
            knownBottom >= 0 &&
            knownTop + knownBottom <= game.players[player].deck.length,
          "Identify the randomized portion of the deck",
        );
        const beforeTurn = game.turn === 0;
        requireMatch(beforeTurn || next.level, "Set the event level for this remedy");
        if (!beforeTurn && next.level === "professional") {
          (next.championPresentations ??= []).push({
            gameNumber: command.gameNumber,
            player,
            outcome: "empty",
            penalty: "warning",
          });
          break;
        }
        requireMatch(
          !game.suspendedAction && !game.prompt,
          "Finish the pending game choice before searching",
        );
        const search = { player, knownTop, knownBottom };
        const casual = !beforeTurn && next.level === "casual";
        const candidates = championCandidates(
          game,
          search,
          beforeTurn || casual ? next.decks[player] : next.registered[player],
          casual,
        );
        requireMatch(
          !beforeTurn || candidates.length,
          "Restore the missing registered champion before starting",
        );
        const selected =
          command.judgeCard === undefined
            ? candidates[0]
            : candidates.find((c) => c.zone !== "sideboard" && c.card === command.judgeCard);
        requireMatch(
          command.judgeCard === undefined || (!casual && selected),
          "Choose an eligible judge search result",
        );
        if (casual && candidates.length) next.championSearch = search;
        else finishChampionSearch(next, search, selected);
        break;
      }
      case "correctMissedRunes":
      case "correctMissedDraws": {
        const game = next.game;
        requireMatch(
          next.policy === "tournament" &&
            next.phase === "playing" &&
            game &&
            game.phase !== "mulligan" &&
            command.gameNumber === next.results.length + 1,
          "Choose the active tournament game",
        );
        requireMatch(
          players.includes(command.player) &&
            Number.isSafeInteger(command.incidentTurn) &&
            command.incidentTurn >= 1 &&
            command.incidentTurn <= game.turn,
          "Choose a player and a turn that has begun",
        );
        const order = (next.drawCorrections?.length ?? 0) + (next.runeCorrections?.length ?? 0) + 1;
        const timely = !remedyRoundCycleCompleted(game, command.incidentTurn);
        if (command.type === "correctMissedRunes") {
          const { type: _type, ...report } = command;
          requireMatch(
            report.incidentId.trim() &&
              !next.runeCorrections?.some((r) => r.incidentId === report.incidentId),
            "Choose a new rune incident",
          );
          requireMatch(
            [report.ready, report.exhausted, report.ready + report.exhausted].every(
              (n) => Number.isSafeInteger(n) && n >= 0,
            ) && report.ready + report.exhausted > 0,
            "Choose the missing ready and exhausted rune counts",
          );
          (next.runeCorrections ??= []).push({
            ...report,
            order,
            outcome: timely ? "pending" : "continued",
          });
        } else {
          const { type: _type, ...report } = command;
          requireMatch(
            report.incidentId.trim() &&
              !next.drawCorrections?.some((r) => r.incidentId === report.incidentId),
            "Choose a new draw incident",
          );
          const count = report.confirmedCount;
          requireMatch(
            count === null || (Number.isSafeInteger(count) && count > 0),
            "Choose a positive missed draw count",
          );
          (next.drawCorrections ??= []).push({
            ...report,
            order,
            outcome: count !== null && timely ? "pending" : "continued",
          });
        }
        restorePendingCorrections(next);
        if (next.game?.winner) finishGame(next, next.game.winner);
        break;
      }
      case "correctMissedScore": {
        const game = next.game;
        requireMatch(
          next.policy === "tournament" &&
            next.phase === "playing" &&
            game &&
            command.gameNumber === next.results.length + 1,
          "Choose the active tournament game",
        );
        requireMatch(
          command.method === "hold" || command.method === "conquer",
          "Only a missed hold or conquer point uses this remedy",
        );
        requireMatch(
          players.includes(command.player) &&
            Number.isSafeInteger(command.incidentTurn) &&
            command.incidentTurn >= 1 &&
            command.incidentTurn <= game.turn,
          "Choose a player and a turn that has begun",
        );
        requireMatch(
          command.incidentId.trim() &&
            !next.scoreCorrections?.some((c) => c.incidentId === command.incidentId),
          "Choose a new scoring incident",
        );
        const previous = game.players[command.player].points;
        const total = command.confirmedTotal;
        requireMatch(
          total === null || (Number.isSafeInteger(total) && total >= previous),
          "The confirmed score cannot decrease",
        );
        const corrected =
          total !== null &&
          total > previous &&
          !remedyRoundCycleCompleted(game, command.incidentTurn);
        const { type: _type, ...record } = command;
        (next.scoreCorrections ??= []).push({
          ...record,
          previous,
          outcome: corrected ? "corrected" : "continued",
        });
        if (corrected) {
          // A pending replacement replays its checkpoint. Preserve the missing points there as well.
          let checkpoint: GameState | undefined = game;
          while (checkpoint) {
            checkpoint.players[command.player].points += total - previous;
            checkpoint = checkpoint.suspendedAction?.checkpoint;
          }
          delete next.decision;
          if (game.winOnNextPoint) {
            game.winner = command.player;
            game.phase = "finished";
            game.prompt = undefined;
            event(game, { type: "won", player: command.player });
          } else checkVictory(game);
          if (game.winner) finishGame(next, game.winner);
        }
        break;
      }
      case "checkPresentedDeck": {
        requireMatch(
          next.policy === "tournament" &&
            !next.results.length &&
            !next.roundEnd &&
            command.shuffledAndPresented === true &&
            ((next.phase === "prepareGame" &&
              (next.bestOf !== 1 || next.bestOfOneSideboarding === false)) ||
              (next.phase === "sideboarding" && next.bestOf === 1 && !next.results.length) ||
              (next.phase === "playing" && next.afterOpeningMulligans)),
          "Check a shuffled and presented deck before the draw or immediately after mulligans",
        );
        const checked = new Set(
          next.deckChecks?.flatMap((check) => check.decks.map((d) => d.player)),
        );
        requireMatch(command.decks.length > 0, "Choose an unchecked deck");
        for (const { player } of command.decks) {
          requireMatch(
            players.includes(player) && !checked.has(player),
            "Choose an unchecked deck",
          );
          checked.add(player);
        }
        requireMatch(
          Number.isSafeInteger(command.durationMs) &&
            command.durationMs >= 0 &&
            Number.isSafeInteger(matchExtensionMs(next) + command.durationMs),
          "Invalid deck check duration",
        );
        (next.deckChecks ??= []).push({
          durationMs: command.durationMs,
          decks: command.decks.map(({ player, observed }) => ({
            player,
            mismatches: mismatchedDeckElements(next.decks[player], observed),
          })),
        });
        break;
      }
      case "consultVideo":
        requireMatch(
          next.policy === "tournament" &&
            next.level === "professional" &&
            command.authority === "headJudge",
          "Only the Professional event head judge may consult video",
        );
        requireMatch(
          command.requestedBy === "judge" && !next.judgeCall?.videoRequestedBy,
          "Do not consult video at a player's request",
        );
        (next.videoConsultations ??= []).push({
          gameNumber: next.results.length + 1,
          ...(next.judgeCall && { callId: next.judgeCall.id }),
        });
        break;
      case "resolveJudgeCall": {
        const call = next.judgeCall;
        requireMatch(call && call.id === command.callId, "No matching open judge call");
        requireMatch(authorizedJudge(command.authority, next.level), "Choose an authorized judge");
        requireMatch(
          !call.appealedRuling || command.authority !== "floorJudge",
          "An appeal requires the head judge or a designated appeals judge",
        );
        requireMatch(
          Number.isSafeInteger(command.durationMs) && command.durationMs >= 0,
          "Invalid judge call duration",
        );
        const answer = command.watcherAnswer;
        if (call.watcherWording || answer !== undefined)
          requireMatch(
            call.watcherWording && answer && matchesWordingRequest(call.watcherWording, answer),
            "Supply the Watcher wording in the requested language",
          );
        const original = next.judgeRulings?.find((r) => r.id === call.appealedRuling);
        const totalDuration = command.durationMs + (original?.durationMs ?? 0);
        requireMatch(Number.isSafeInteger(totalDuration), "Invalid judge call duration");
        const recommended =
          !next.roundEnd && totalDuration > 60000
            ? Math.max(0, totalDuration - (original?.extensionMs ?? 0))
            : 0;
        if (command.sleeveRuling !== undefined)
          requireMatch(
            call.sleeveInspectionOf &&
              ["allowed", "disallowSpecific", "disallowGenerally"].includes(command.sleeveRuling),
            "Choose a sleeve decision for the open inspection",
          );
        if (command.championSleeveEntry) {
          requireMatch(
            call.sleeveInspectionOf &&
              next.phase === "playing" &&
              next.game?.players[call.sleeveInspectionOf].chosenChampion &&
              command.sleeveRuling === "allowed",
            "Confirm a Chosen Champion sleeve on an active inspection",
          );
          requireMatch(
            championSleeveMatches(command.championSleeveEntry) &&
              (command.championSleeveEntry.mainDeck !== null ||
                (next.level !== "professional" && next.level !== "competitive")),
            "Match the Chosen Champion sleeve to the Main Deck before zone entry",
          );
        }
        if (command.openingPresentation) {
          const observation = command.openingPresentation;
          requireMatch(
            players.includes(observation.player) &&
              (next.phase === "prepareGame" ||
                (next.phase === "sideboarding" && next.bestOf === 1 && !next.results.length)),
            "Inspect the game opening before drawing hands",
          );
          const issue = openingPresentationIssue(
            observation,
            next.decks[observation.player],
            next.level === "professional",
          );
          if (issue) requireMatch(false, issue);
        }
        if (command.boardInspection) {
          requireMatch(next.phase === "playing" && next.game, "Inspect the active game board");
          if (next.level === "competitive" || next.level === "professional") {
            const issue = boardLayoutIssue(next.game, command.boardInspection);
            if (issue) requireMatch(false, issue);
          }
        }
        let oppositeRuneDeckSideRecommendedFor: PlayerId | undefined;
        if (command.zoneLayout) {
          const layout = command.zoneLayout;
          requireMatch(
            next.game && next.phase === "playing" && players.includes(layout.player),
            "Inspect an active player's zones",
          );
          if (next.level === "competitive" || next.level === "professional") {
            const issue = zoneLayoutIssue(layout);
            if (issue) requireMatch(false, issue);
            if (layout.runeDeckSide === layout.mainDeckSide)
              oppositeRuneDeckSideRecommendedFor = layout.player;
          }
        }
        const granted = command.attendanceBreak;
        if (granted)
          requireMatch(
            call.requestedBreakMs &&
              Number.isSafeInteger(granted.durationMs) &&
              granted.durationMs > 0 &&
              granted.durationMs <= call.requestedBreakMs &&
              next.phase !== "playing" &&
              granted.window === (next.results.length ? "betweenGames" : "beforeRoundClock"),
            "Confirm a timely request and a grant within its duration",
          );
        const extensionMs = command.extensionMs ?? recommended;
        requireMatch(
          Number.isSafeInteger(extensionMs) &&
            extensionMs >= 0 &&
            Number.isSafeInteger(matchExtensionMs(next) + extensionMs + (granted?.durationMs ?? 0)),
          "Invalid match time extension",
        );
        (next.judgeRulings ??= []).push({
          ...call,
          ...(call.watcherWording &&
            answer && { watcherWording: { ...call.watcherWording, text: answer.text } }),
          ...(command.openingPresentation && {
            openingPresentation: {
              gameNumber: next.results.length + 1,
              player: command.openingPresentation.player,
            },
          }),
          ...(oppositeRuneDeckSideRecommendedFor && { oppositeRuneDeckSideRecommendedFor }),
          ...(command.sleeveRuling && { sleeveRuling: command.sleeveRuling }),
          ...(granted && { attendanceBreak: { ...granted } }),
          authority: command.authority,
          durationMs: command.durationMs,
          extensionMs,
        });
        delete next.judgeCall;
        break;
      }
      case "setDeviceRuling":
        requireMatch(
          next.policy === "tournament" &&
            ["noteSheet", "score", "strategy", "other"].includes(command.use) &&
            (command.allowed === null || typeof command.allowed === "boolean"),
          "Choose a tournament device ruling",
        );
        if (command.allowed === null) delete next.deviceRulings?.[command.use];
        else (next.deviceRulings ??= {})[command.use] = command.allowed;
        break;
      case "askJudgeQuestion":
      case "assessJudgeAnswer": {
        const call = next.judgeCall;
        requireMatch(
          call && call.id === command.callId && players.includes(command.player),
          "Choose a player and open judge call",
        );
        if (command.type === "askJudgeQuestion") {
          requireMatch(
            typeof command.question === "string" && command.question.trim(),
            "Provide a question for the player",
          );
          const inquiries = (call.questions ??= {});
          (inquiries[command.player] ??= []).push({ question: command.question });
        } else {
          const question = call.questions?.[command.player]?.[command.questionNumber - 1];
          requireMatch(
            Number.isSafeInteger(command.questionNumber) &&
              question?.answer &&
              !question.assessment,
            "Choose an answered question awaiting review",
          );
          requireMatch(
            ["complete", "incomplete", "dishonest"].includes(command.assessment),
            "Choose a judge assessment",
          );
          question.assessment = command.assessment;
        }
        break;
      }
      case "requestHandDisclosure": {
        const call = next.judgeCall;
        requireMatch(
          call &&
            call.id === command.callId &&
            next.phase === "playing" &&
            next.game &&
            players.includes(command.player),
          "Choose an active player and open judge call",
        );
        const inquiries = (call.handInquiries ??= {});
        requireMatch(
          !inquiries[command.player],
          "This player already has a hand inquiry on this call",
        );
        inquiries[command.player] = {};
        break;
      }
      case "requestNoteExplanation":
        requireMatch(
          next.policy === "tournament" && players.includes(command.player),
          "Choose a tournament player",
        );
        (next.noteInquiries ??= {})[command.player] = {};
        break;
      case "overpayment": {
        requireMatch(
          next.policy === "tournament",
          "Overpayment remedies require tournament policy",
        );
        requireMatch(
          next.phase === "playing" && next.game && !next.game.winner,
          "No unresolved game is in progress",
        );
        requireMatch(
          command.incidentId.trim() &&
            !next.overpayments?.some((entry) => entry.id === command.incidentId),
          "An overpayment requires a unique incident ID",
        );
        requireMatch(
          command.assessment !== "changedResult",
          "Adjudicate a result-changing overpayment as a General Error",
        );
        const remedy = command.remedy;
        if (remedy.type === "rewind") {
          const result = rewindPaidAction(
            next.game,
            next.decision,
            command.player,
            remedy.source,
            remedy.payment,
          );
          requireMatch(result.ok, result.ok ? "" : result.error);
          next.game = result.game;
          next.decision = undefined;
        }
        (next.overpayments ??= []).push({
          id: command.incidentId,
          player: command.player,
          outcome: remedy.type === "rewind" ? "rewound" : "continued",
          penalty: command.assessment === "advantageous" ? "warning" : "none",
        });
        break;
      }
      case "rewindPaidAction":
      case "changeDecision": {
        requireMatch(
          next.policy === "tournament",
          "Gameplay decision policy requires tournament rules",
        );
        requireMatch(next.phase === "playing" && next.game, "No unresolved game is in progress");
        const result =
          command.type === "rewindPaidAction"
            ? rewindPaidAction(
                next.game,
                next.decision,
                command.player,
                command.source,
                command.payment,
              )
            : reverseDecision(next.game, next.decision, command.player, command);
        requireMatch(result.ok, result.ok ? "" : result.error);
        next.game = result.game;
        // Reversing the latest action does not revive an older decision window.
        next.decision = undefined;
        break;
      }
      case "confirmFiniteLoop": {
        requireMatch(
          next.policy === "tournament" &&
            next.phase === "playing" &&
            next.game &&
            next.game.phase !== "mulligan" &&
            !next.forcedLoop &&
            !next.finiteLoop &&
            !next.judgeCall,
          "Confirm a finite loop in an active tournament game",
        );
        const { maintainers, steps } = command;
        requireMatch(
          maintainers.length > 0 &&
            maintainers.every((p) => players.includes(p)) &&
            new Set(maintainers).size === maintainers.length &&
            steps.length > 0 &&
            steps.every(
              (s) =>
                players.includes(s.player) &&
                (s.action.type === "pass" || maintainers.includes(s.player)),
            ),
          "Specify the maintaining players and their fixed sequence of actions",
        );
        const order = [next.game.turnPlayer, other(next.game.turnPlayer)];
        const id = (next.lastFiniteLoopId = (next.lastFiniteLoopId ?? 0) + 1);
        next.finiteLoop = {
          id,
          steps: structuredClone(steps),
          maintainers: [...maintainers],
          responders: [
            ...order.filter((p) => maintainers.includes(p)),
            ...order.filter((p) => !maintainers.includes(p)),
          ],
          progress: { iterations: 0, steps: 0 },
        };
        break;
      }
      case "withdrawFiniteLoop":
        requireMatch(next.finiteLoop, "No finite loop to withdraw");
        delete next.finiteLoop;
        break;
      case "withdrawForcedLoopRuling":
        requireMatch(next.forcedLoop, "No forced loop ruling to withdraw");
        delete next.forcedLoop;
        break;
      case "confirmForcedLoop": {
        // The judge establishes that no player makes a decision or takes an action to sustain it.
        requireMatch(
          next.policy === "tournament" &&
            next.phase === "playing" &&
            next.game &&
            next.game.phase !== "mulligan" &&
            !next.game.winner &&
            !next.finiteLoop &&
            !next.forcedLoop &&
            !next.judgeCall,
          "Confirm a forced loop in an active tournament game",
        );
        next.forcedLoop = { responding: next.game.turnPlayer, firstDeclined: false };
        break;
      }
      case "drawGame":
        drawCurrentGame(next);
        break;
      case "lateMatchLoss":
        requireMatch(
          next.policy === "tournament" &&
            players.includes(command.player) &&
            next.phase !== "playing" &&
            next.results.every((r) => r.reason === "gameLoss"),
          "Record lateness before play",
        );
        endMatchByAgreementOrConcession(next, "lateArrival", other(command.player));
        break;
      case "absence":
        requireMatch(
          next.policy === "tournament" &&
            players.includes(command.player) &&
            next.results.length === 0 &&
            next.phase !== "playing",
          "Record absence before the match is played",
        );
        endMatchByAgreementOrConcession(next, "absence", other(command.player));
        break;
      case "conductMatchLoss":
        requireMatch(
          next.policy === "tournament" &&
            players.includes(command.player) &&
            (command.reason === "disqualification" ||
              command.reason === "improperWinner" ||
              command.reason === "unsportingConduct" ||
              command.reason === "outsideAssistance"),
          "Choose a tournament conduct ruling",
        );
        endMatchByAgreementOrConcession(next, command.reason, other(command.player));
        break;
      case "refusalToPlay":
        requireMatch(
          next.policy === "tournament",
          "Refusal to play requires tournament adjudication",
        );
        requireMatch(players.includes(command.player), "Unknown player");
        endMatchByAgreementOrConcession(next, "refusalToPlay", other(command.player));
        break;
      case "gameLoss": {
        requireMatch(next.policy === "tournament", "Game-loss penalties require tournament policy");
        const winner = other(command.loser);
        if (next.phase === "playing" && next.game) {
          next.game.winner = winner;
          next.game.phase = "finished";
          next.game.prompt = undefined;
        }
        finishGame(next, winner, true);
        break;
      }
      case "restartGame": {
        requireMatch(
          next.phase === "playing" && next.game && !next.game.winner,
          "No unresolved game is in progress",
        );
        delete next.loopPriority;
        delete next.finiteLoop;
        delete next.forcedLoop;
        next.drawOffer = undefined;
        const countdown = next.game.roundEnd ? structuredClone(next.game.roundEnd) : undefined;
        const sudden = next.game.winOnNextPoint;
        next.ready = { p1: true, p2: true };
        delete next.championSearch;
        for (const incident of next.championPresentations ?? [])
          if (incident.gameNumber === next.results.length + 1) incident.restarted = true;
        closePendingCorrections(next);
        startGame(next);
        if (next.game) {
          next.game.roundEnd = countdown;
          next.game.winOnNextPoint = sudden;
        }
        break;
      }
      case "startRoundClock": {
        requireMatch(
          next.policy === "tournament" && next.awaitingRoundStart,
          "The round is already underway",
        );
        delete next.awaitingRoundStart;
        const game = next.game;
        if (next.phase === "playing" && game?.awaitingRoundStart) {
          const result = startPreparedRoundClock(game);
          requireMatch(result.ok, result.ok ? "" : result.error);
          next.game = result.state;
          if (next.game.winner) finishGame(next, next.game.winner);
        }
        break;
      }
      case "roundTime":
        requireMatch(next.policy === "tournament", "Round timing requires tournament policy");
        requireMatch(
          !next.eventRoundMode || command.mode === next.eventRoundMode,
          "Use the event round structure for time adjudication",
        );
        requireMatch(!next.awaitingRoundStart, "The round clock has not started");
        requireMatch(!next.roundEnd, "Round time was already announced");
        requireMatch(!next.judgeCall, "Play is paused for a judge call");
        const elapsed = command.elapsedAfterRoundMs ?? 0;
        requireMatch(
          Number.isSafeInteger(elapsed) && elapsed >= matchExtensionMs(next),
          "The match time extension has not elapsed",
        );
        next.roundEnd = { mode: command.mode };
        if (next.phase !== "playing") {
          if (command.mode === "swiss" || next.wins.p1 !== next.wins.p2) closeByGameWins(next);
          else next.roundEnd.tiebreakGame = true;
        } else {
          requireMatch(next.game, "No game is in progress");
          announceCountdown(
            next.game,
            4,
            command.mode === "elimination" && next.wins.p1 === next.wins.p2,
          );
        }
        break;
      default:
        throw new IllegalMatchAction("Unknown adjudication");
    }
    return successfulMatchAction(next, state);
  } catch (error) {
    if (!(error instanceof IllegalMatchAction)) throw error;
    return { ok: false, state, error: error.message };
  }
}
/** Records a draw through the trusted official boundary. Players use the offer and acceptance actions. */
export function declareMatchGameDraw(state: MatchState): MatchActionResult {
  return adjudicateMatch(state, { type: "drawGame" });
}
/** Trusted inspection. A hosting service must authorize the judge before calling this. */
export function inspectTournamentNoteSheet(state: MatchState, player: PlayerId) {
  requireMatch(
    state.policy === "tournament" && players.includes(player),
    "Choose a tournament player",
  );
  return {
    entries: [...(state.matchNotes?.[player] ?? [])],
    inquiry: structuredClone(state.noteInquiries?.[player]),
  };
}
export function matchExtensionMs(state: MatchState): number {
  const checkTime = (state.deckChecks ?? []).reduce((sum, check) => sum + check.durationMs, 0);
  return (state.judgeRulings ?? []).reduce(
    (sum, ruling) => sum + ruling.extensionMs + (ruling.attendanceBreak?.durationMs ?? 0),
    checkTime + (state.lateArrivals ?? []).reduce((sum, r) => sum + r.extensionMs, 0),
  );
}
/** Private selections/decklists stay private until the appropriate reveal. */
function viewJudgeCall<T extends JudgeCall>(call: T, viewer: PlayerId): T {
  const view = structuredClone(call);
  if (view.watcherWording?.requester !== viewer) delete view.watcherWording;
  if (view.questions) {
    delete view.questions[other(viewer)];
    if (!view.questions[viewer]) delete view.questions;
  }
  if (view.handInquiries) {
    delete view.handInquiries[other(viewer)];
    if (!view.handInquiries[viewer]) delete view.handInquiries;
  }
  return view;
}
export function projectMatch(state: MatchState, viewer: PlayerId) {
  requireMatch(players.includes(viewer), "Unknown match viewer");
  const lastShown = state.lastShownHands?.[other(viewer)];
  const mayConsultOutsideNotes =
    state.phase === "finished" ||
    state.phase === "prepareGame" ||
    state.phase === "sideboarding" ||
    (state.phase === "selectBattlefields" && state.results.length > 0);
  return {
    phase: state.phase,
    ...(state.phase === "playing" && lastShown && { opponentLastShown: [...lastShown] }),
    ...(state.policy === "tournament"
      ? {
          awaitingRoundStart: !!state.awaitingRoundStart,
          ...(state.spectatorPauseRequested && { spectatorPauseRequested: true }),
          ...(state.eventOpeningNotices && { eventOpeningNotices: [...state.eventOpeningNotices] }),
          ...(state.finiteLoop && { finiteLoop: structuredClone(state.finiteLoop) }),
          ...(state.forcedLoop && { forcedLoop: { ...state.forcedLoop } }),
          championPresentations: structuredClone(state.championPresentations ?? []),
          ...(state.championSearch && {
            championSearch: {
              player: state.championSearch.player,
              ...(state.game &&
                state.championSearch.player === viewer && {
                  options: championCandidates(
                    state.game,
                    state.championSearch,
                    state.decks[viewer],
                    true,
                  ),
                }),
            },
          }),
          ...(state.physicalCorrections?.some((c) => c.deadline === "immediate") && {
            awaitingPhysicalCardCorrection: true,
          }),
          ...(state.coverage && { coverage: { ...state.coverage } }),
          mayConsultOutsideNotes,
          informationAnswers: structuredClone(state.informationAnswers ?? []),
          judgeCall: state.judgeCall && viewJudgeCall(state.judgeCall, viewer),
          judgeRulings: (state.judgeRulings ?? []).map((r) => viewJudgeCall(r, viewer)),
          timeExtensionMs: matchExtensionMs(state),
          scoreChanges: (state.scoreChanges ?? []).map((change, index) => ({
            ...structuredClone(change),
            id: index + 1,
          })),
          trackerAnnouncements: structuredClone(state.trackerAnnouncements ?? []),
          runeCorrections: structuredClone(state.runeCorrections ?? []),
          drawCorrections: structuredClone(state.drawCorrections ?? []),
          scoreCorrections: structuredClone(state.scoreCorrections ?? []),
          noteSheet: inspectTournamentNoteSheet(state, viewer),
          ...(state.phase === "selectBattlefields" &&
            !state.results.length &&
            !state.matchNotes?.[other(viewer)]?.length && { opponentNoteSheet: [] as string[] }),
          ...(mayConsultOutsideNotes && {
            outsideNotes: [...(state.outsideNotes?.[viewer] ?? [])],
          }),
          mayUseElectronicNotes: mayUseTournamentDevice(
            state.phase === "finished" ? "betweenMatches" : "match",
            state.level,
            "noteSheet",
            state.deviceRulings,
          ),
        }
      : {}),
    bestOf: state.bestOf,
    ...(state.bestOf === 1 &&
      state.bestOfOneSideboarding !== false &&
      !state.results.length &&
      (state.phase === "prepareGame" || state.phase === "sideboarding") && {
        // 406.1.h.1: both Legends are already face up during field and starter selection.
        legendZones: { p1: state.registered.p1.legend, p2: state.registered.p2.legend },
      }),
    ...(state.bestOf === 1 && { bestOfOneSideboarding: state.bestOfOneSideboarding ?? true }),
    wins: structuredClone(state.wins),
    winner: state.winner,
    drawOffer: state.drawOffer && { ...state.drawOffer },
    matchConclusion: state.matchConclusion,
    roundEnd: state.roundEnd ? structuredClone(state.roundEnd) : undefined,
    results: structuredClone(state.results),
    chooser: state.chooser,
    firstPlayer: state.firstPlayer,
    selected:
      !state.selected.p1 || !state.selected.p2
        ? state.selected[viewer]
          ? { [viewer]: state.selected[viewer] }
          : {}
        : structuredClone(state.selected),
    ready: structuredClone(state.ready),
    deck: structuredClone(state.decks[viewer]),
    ...(state.policy === "tournament" &&
    state.openDecklists &&
    (state.phase === "selectBattlefields" ||
      state.phase === "prepareGame" ||
      state.phase === "sideboarding")
      ? { opponentRegisteredDeck: structuredClone(state.registered[other(viewer)]) }
      : {}),
    opponentSideboardCount: state.decks[other(viewer)].sideboard?.length ?? 0,
    availableBattlefields: availableMatchBattlefields(state, viewer),
    game:
      state.game && (state.phase === "playing" || state.phase === "finished")
        ? projectGame(state.game, viewer)
        : undefined,
  };
}
