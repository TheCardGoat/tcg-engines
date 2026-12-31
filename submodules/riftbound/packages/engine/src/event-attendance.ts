import { getGameplayCard, limitedBlankBattlefieldId } from "@tcg/riftbound-cards/gameplay";
import type { LimitedSeries } from "./limited-series.ts";
import { swissDraw, type SwissPairingRecord } from "./swiss-pairings.ts";
import { recordTournamentRuling, type TournamentRulingResult } from "./tournament-error.ts";
import { matchExtensionMs, applyMatchAction, adjudicateMatch, type MatchState } from "./match.ts";
import type { StandardEvent } from "./standard-event.ts";
import type { PlayerId } from "./types.ts";

export interface EventDrop {
  round: number;
  reason: "voluntary" | "absence";
}

export interface EventRoundPairings {
  swiss?: true;
  round: number;
  /** Omitted for consecutively numbered tables starting at one. */
  tableNumbers?: number[];
  tables: [string, string][];
  byes: string[];
}

export function eventRoundPairings(event: StandardEvent, round: number) {
  return event.initialCutPairings?.round === round
    ? event.initialCutPairings
    : event.roundPairings?.find((pairings) => pairings.round === round);
}

function upcomingRound(event: StandardEvent) {
  return event.phase === "registration" ? 1 : (event.round ?? 1) + 1;
}

function venueDraw(
  round: number,
  tables: readonly (readonly [string, string])[],
  byes: readonly string[],
  tableNumbers?: readonly number[],
): EventRoundPairings {
  if (
    tableNumbers &&
    (tableNumbers.length !== tables.length ||
      new Set(tableNumbers).size !== tables.length ||
      tableNumbers.some((n) => !Number.isSafeInteger(n) || n <= 0))
  )
    throw Error("Give each table a unique venue number");
  return {
    round,
    tables: tables.map(([a, b]) => [a, b]),
    byes: [...byes],
    ...(tableNumbers && { tableNumbers: [...tableNumbers] }),
  };
}

function retainSeatedEntrants(event: StandardEvent, draw: EventRoundPairings) {
  return event.seatedBeforeRound?.filter(
    (arrival) =>
      arrival.round !== draw.round ||
      draw.tables[
        draw.tableNumbers ? draw.tableNumbers.indexOf(arrival.table) : arrival.table - 1
      ]?.includes(arrival.entrant),
  );
}

/** Record the deciding result of a posted playoff table, including an adjudicated loss. */
export function recordPlayoffMatchResult(
  event: StandardEvent,
  match: MatchState | LimitedSeries,
): StandardEvent {
  const seats = match.eventSeats;
  const round = match.eventRound;
  if (
    match.eventRoundMode !== "elimination" ||
    !event.id ||
    match.eventId !== event.id ||
    !event.initialCutPairings ||
    round === undefined ||
    round < event.initialCutPairings.round ||
    !seats ||
    !eventRoundPairings(event, round)?.tables.some(
      ([a, b]) => seats.includes(a) && seats.includes(b),
    )
  )
    throw Error("Choose a match from this event's playoff draw");
  if (match.phase !== "finished" || !match.winner)
    throw Error("The playoff match needs a decisive result");
  const [winner, loser] = match.winner === "p1" ? seats : [seats[1], seats[0]];
  const prior = event.playoffResults?.find((r) => r.round === round && seats.includes(r.winner));
  if (prior?.winner === winner && prior.loser === loser) return event;
  if (prior || event.phase !== "started" || round !== (event.round ?? 1))
    throw Error("Cannot replace a recorded playoff result");
  return { ...event, playoffResults: [...(event.playoffResults ?? []), { round, winner, loser }] };
}

/** Equal interests in all subsequent tournament prizes under 704.5, independent of final rank. */
export function recordEvenPlayoffPrizeSplit(
  event: StandardEvent,
  agreement: {
    organizerApproved: boolean;
    agreedBy: readonly string[];
    disposition: "continue" | "end";
  },
): StandardEvent {
  const round = event.round ?? 1;
  if (
    event.phase !== "started" ||
    !event.initialCutPairings ||
    event.initialCutPairings.round > round ||
    event.evenPrizeSplit ||
    event.finalPrizeAgreement
  )
    throw Error("Choose an ongoing playoff without a prior prize agreement");
  const policy = event.playoffPrizePolicy;
  if (
    !policy?.prizeKinds.length ||
    !policy.prizeKinds.every((kind) => ["cash", "storeCredit", "unopenedProduct"].includes(kind))
  )
    throw Error("The event must offer eligible prizes only");
  if (agreement.disposition !== "continue" && agreement.disposition !== "end")
    throw Error("Choose whether to continue the playoff");
  if (policy.majorStreamed && agreement.disposition === "end")
    throw Error("Major streamed events must play for final rankings");
  const eliminated = new Set(event.playoffResults?.map((result) => result.loser));
  const recipients = event.entrants
    .filter(
      (entry) => event.cutRanks?.includes(entry.id) && !entry.drop && !eliminated.has(entry.id),
    )
    .map((entry) => entry.id);
  const consent = new Set(agreement.agreedBy);
  if (
    !agreement.organizerApproved ||
    recipients.length < 2 ||
    agreement.agreedBy.length !== recipients.length ||
    !recipients.every((id) => consent.has(id))
  )
    throw Error("Require organizer approval and agreement from every remaining player");
  return {
    ...event,
    phase: agreement.disposition === "end" ? "finished" : "started",
    evenPrizeSplit: { round, recipients, disposition: agreement.disposition },
  };
}

interface FinalPrizeTerms {
  organizerApproved: boolean;
  agreedBy: readonly string[];
  droppingEntrant: string;
  firstPrize: string;
  secondPrize: string;
}

/** 704.5. The scorekeeper records the organizer's approval and both finalists' agreement. */
export function recordFinalPrizeAgreement(
  event: StandardEvent,
  match: MatchState,
  agreement: FinalPrizeTerms,
): { event: StandardEvent; match: MatchState };
export function recordFinalPrizeAgreement(
  event: StandardEvent,
  match: LimitedSeries,
  agreement: FinalPrizeTerms,
): { event: StandardEvent; match: LimitedSeries };
export function recordFinalPrizeAgreement(
  event: StandardEvent,
  match: MatchState | LimitedSeries,
  agreement: FinalPrizeTerms,
): { event: StandardEvent; match: MatchState | LimitedSeries } {
  const seats = match.eventSeats;
  const round = event.round ?? 1;
  const draw = eventRoundPairings(event, round);
  if (
    !seats ||
    match.phase === "finished" ||
    match.eventRound !== round ||
    match.eventRoundMode !== "elimination" ||
    !event.id ||
    event.id !== match.eventId ||
    draw?.tables.length !== 1 ||
    draw.byes.length ||
    !seats.every(
      (id) => draw.tables[0].includes(id) && event.entrants.some((e) => e.id === id && !e.drop),
    ) ||
    event.playoffResults?.some((r) => r.round === round) ||
    event.finalPrizeAgreement ||
    event.evenPrizeSplit
  )
    throw Error("Choose the current single-elimination final");
  if (
    !agreement.organizerApproved ||
    agreement.agreedBy.length !== 2 ||
    !seats.every((id) => agreement.agreedBy.includes(id)) ||
    !seats.includes(agreement.droppingEntrant) ||
    !agreement.firstPrize.trim() ||
    !agreement.secondPrize.trim()
  )
    throw Error(
      "Record organizer approval, both finalists’ agreement on prizes, and the agreed drop",
    );
  const dropsFirst = seats[0] === agreement.droppingEntrant;
  let settled: MatchState | LimitedSeries;
  if ("registered" in match) {
    const result = applyMatchAction(match, dropsFirst ? "p1" : "p2", { type: "concedeMatch" });
    if (!result.ok) throw Error(result.error);
    settled = result.state;
  } else {
    settled = {
      ...match,
      phase: "finished",
      winner: dropsFirst ? "p2" : "p1",
      game: undefined,
      awaitingRoundStart: undefined,
      maySideboard: false,
    };
  }
  const recorded = recordPlayoffMatchResult(event, settled);
  return {
    match: settled,
    event: {
      ...dropEventPlayer(recorded, agreement.droppingEntrant),
      finalPrizeAgreement: {
        winner: seats[dropsFirst ? 1 : 0],
        runnerUp: agreement.droppingEntrant,
        firstPrize: agreement.firstPrize,
        secondPrize: agreement.secondPrize,
      },
    },
  };
}

/** Publish or correct the upcoming draw. The first cut draw uses its ranked bye procedure. */
export function postEventRoundPairings(
  event: StandardEvent,
  round: number,
  tables: readonly (readonly [string, string])[],
  byes: readonly string[] = [],
  tableNumbers?: readonly number[],
): StandardEvent {
  if (event.finalSwissRound !== undefined && round >= event.finalSwissRound && !event.cutRanks)
    throw Error("Use final Swiss standings to correct the draw, or post the playoff cut");
  if (eventRoundPairings(event, round)?.swiss)
    throw Error("Correct the Swiss draw using the scorekeeper records");
  return publishRound(event, round, tables, byes, tableNumbers);
}

/** Publish an ordinary Swiss draw from scorekeeper totals and actual opponent history. */
export function postSwissRoundPairings(
  event: StandardEvent,
  round: number,
  records: readonly SwissPairingRecord[],
  tableNumbers?: readonly number[],
): StandardEvent {
  if (event.cutRanks || (event.finalSwissRound !== undefined && round >= event.finalSwissRound))
    throw Error("Use the posted playoff or final Swiss procedure");
  const active = event.entrants.filter((entrant) => !entrant.drop).map((entrant) => entrant.id);
  const { tables, byes } = swissDraw(active, records);
  return publishRound(event, round, tables, byes, tableNumbers, true);
}

/** Rule 202.2.a.1. The scorekeeper supplies current standings in rank order. */
export function postPowerPairedFinalRound(
  event: StandardEvent,
  round: number,
  standings: readonly string[],
  tableNumbers?: readonly number[],
): StandardEvent {
  if (event.cutRanks || (event.finalSwissRound !== undefined && event.finalSwissRound !== round))
    throw Error("Power pair only the final Swiss round");
  const tables: [string, string][] = [];
  for (let i = 1; i < standings.length; i += 2) tables.push([standings[i - 1], standings[i]]);
  const byes = standings.length % 2 ? standings.slice(-1) : [];
  return { ...publishRound(event, round, tables, byes, tableNumbers), finalSwissRound: round };
}

function validateWithdrawalByes(
  originalSize: number,
  remaining: readonly string[],
  byes: readonly string[],
) {
  const bracketSize = 2 ** Math.ceil(Math.log2(originalSize));
  const needed = Math.min(remaining.length, bracketSize - remaining.length);
  if (byes.length !== needed || remaining.slice(0, needed).some((id) => !byes.includes(id)))
    throw Error("Award withdrawal byes to the highest-ranked remaining qualifiers");
}

function publishRound(
  event: StandardEvent,
  round: number,
  tables: readonly (readonly [string, string])[],
  byes: readonly string[],
  tableNumbers?: readonly number[],
  swiss?: true,
): StandardEvent {
  if (
    event.phase === "finished" ||
    round !== upcomingRound(event) ||
    (event.cutRanks && (!event.initialCutPairings || event.initialCutPairings.round >= round))
  )
    throw Error("Post the upcoming round or use the initial cut draw");
  let eligible = event.entrants.filter((e) => !e.drop).map((e) => e.id);
  if (event.initialCutPairings) {
    const previous = eventRoundPairings(event, round - 1);
    const results = (event.playoffResults ?? []).filter((r) => r.round === round - 1);
    if (!previous || results.length !== previous.tables.length)
      throw Error("Record every playoff table before posting the next round");
    const advancing = new Set([...previous.byes, ...results.map((r) => r.winner)]);
    eligible = eligible.filter((id) => advancing.has(id));
    if (advancing.size < 2 || !eligible.length) throw Error("A playoff round requires opponents");
    const withdrawals = event.entrants.filter((entry) => entry.drop && advancing.has(entry.id));
    if (withdrawals.length) {
      const posted = eventRoundPairings(event, round);
      if (
        posted &&
        withdrawals.some(
          ({ id }) => posted.byes.includes(id) || posted.tables.some((t) => t.includes(id)),
        )
      )
        throw Error("Keep the posted playoff pairing after a withdrawal");
      const ranked = (event.cutRanks ?? []).filter((id) => eligible.includes(id));
      validateWithdrawalByes(advancing.size, ranked, byes);
    } else if (!tables.length) throw Error("A playoff round requires opponents");
  }
  const assigned = [...tables.flat(), ...byes];
  if (
    tables.some((t) => t.length !== 2) ||
    new Set(assigned).size !== assigned.length ||
    assigned.some((id) => !eligible.includes(id)) ||
    assigned.length !== eligible.length
  )
    throw Error("Give each eligible participant one pairing or bye");
  const posted = venueDraw(round, tables, byes, tableNumbers);
  if (swiss) posted.swiss = true;
  return {
    ...event,
    roundPairings: [...(event.roundPairings ?? []).filter((p) => p.round !== round), posted],
    seatedBeforeRound: retainSeatedEntrants(event, posted),
  };
}

/** Player-facing lookup exposes their opponent and venue table, or a bye. */
export function findEventSeat(event: StandardEvent, round: number, entrant: string) {
  const draw = eventRoundPairings(event, round);
  if (!draw) throw Error("Pairings have not been posted for this round");
  if (draw.byes.includes(entrant)) return { kind: "bye" as const, round };
  const index = draw.tables.findIndex((pair) => pair.includes(entrant));
  if (index < 0) throw Error("Entrant has no assignment in this round");
  const [a, b] = draw.tables[index];
  return {
    kind: "match" as const,
    round,
    table: draw.tableNumbers?.[index] ?? index + 1,
    opponent: entrant === a ? b : a,
  };
}

/** Scorekeeper observes the entrant at their seat before the round announcement (405.2). */
export function recordPreRoundArrival(
  event: StandardEvent,
  round: number,
  entrant: string,
  table: number,
): StandardEvent {
  if (round !== upcomingRound(event))
    throw Error("Record pre-round arrival before the round starts");
  const assignment = findEventSeat(event, round, entrant);
  if (assignment.kind !== "match" || assignment.table !== table)
    throw Error("Entrant must arrive at their assigned table");
  const arrivals = event.seatedBeforeRound ?? [];
  if (arrivals.some((a) => a.round === round && a.entrant === entrant && a.table === table))
    return event;
  return { ...event, seatedBeforeRound: [...arrivals, { round, entrant, table }] };
}

/** Physical cards and sealed boosters in the entrant's lawful possession under 414.5. */
export interface LimitedPossessions {
  cards: readonly string[];
  unopenedBoosters: number;
}

/** The scorekeeper records notice and any verified physical possessions at withdrawal. */
export function dropEventPlayer(
  event: StandardEvent,
  player: string,
  possessions?: LimitedPossessions,
): StandardEvent {
  return recordEventDrop(event, player, "voluntary", possessions);
}

function recordEventDrop(
  event: StandardEvent,
  player: string,
  reason: EventDrop["reason"],
  possessions?: LimitedPossessions,
): StandardEvent {
  const entry = event.entrants.find((e) => e.id === player);
  if (!entry) throw Error("Unknown event entrant");
  if (entry.drop && (reason === "absence" || entry.drop.reason === reason)) return event;
  const round = event.round ?? 1;
  const registered =
    event.phase === "started"
      ? event.limitedStages
          ?.find((stage) => stage.firstRound <= round && round <= stage.lastRound)
          ?.registrations.find((r) => r.entrant === player)?.registration.pool
      : undefined;
  const product = possessions ?? (registered && { cards: registered.cards, unopenedBoosters: 0 });
  if (product) {
    if (!Number.isSafeInteger(product.unopenedBoosters) || product.unopenedBoosters < 0)
      throw Error("Record a whole number of unopened boosters");
    for (const id of product.cards) {
      if (id === limitedBlankBattlefieldId) throw Error("Record only physical cards");
      getGameplayCard(id);
    }
  }
  const ownership =
    product && !entry.drop
      ? {
          limitedWithdrawals: [
            ...(event.limitedWithdrawals ?? []),
            {
              entrant: player,
              round,
              cards: [...product.cards],
              unopenedBoosters: product.unopenedBoosters,
            },
          ],
        }
      : {};
  if (event.phase === "registration")
    return { ...event, ...ownership, entrants: event.entrants.filter((e) => e.id !== player) };
  return {
    ...event,
    ...ownership,
    entrants: event.entrants.map((e) =>
      e.id !== player ? e : { ...e, drop: { reason, round: e.drop?.round ?? round } },
    ),
  };
}

/** Scorekeeper announces the start, independently of generating or posting pairings. */
export function beginNextEventRound(event: StandardEvent, round: number): StandardEvent {
  if (event.phase !== "started" || !Number.isSafeInteger(round) || round !== (event.round ?? 1) + 1)
    throw Error("Start the next consecutive event round");
  if (
    event.finalSwissRound !== undefined &&
    round > event.finalSwissRound &&
    !event.initialCutPairings
  )
    throw Error("Post the playoff cut after the final Swiss round");
  if (event.initialCutPairings && !eventRoundPairings(event, round))
    throw Error("Post the playoff draw before starting the round");
  return { ...event, round };
}

/** The head judge may allow a dropped player to return before the following round starts. */
export function reinstateEventPlayer(
  event: StandardEvent,
  player: string,
  decision: { authority: "headJudge" | "floorJudge"; missedRequiredConstruction: boolean },
): StandardEvent {
  const entry = event.entrants.find((e) => e.id === player);
  if (
    !entry?.drop ||
    event.phase !== "started" ||
    decision.authority !== "headJudge" ||
    decision.missedRequiredConstruction !== false ||
    event.cutRanks ||
    entry.drop.round !== (event.round ?? 1)
  )
    throw Error(
      "Re-entry requires head judge approval before the next round, without missed construction or a cut",
    );
  return clearDrop(event, player);
}

function clearDrop(event: StandardEvent, player: string): StandardEvent {
  return {
    ...event,
    entrants: event.entrants.map((entry) => {
      if (entry.id !== player) return entry;
      const { drop, ...active } = entry;
      return active;
    }),
  };
}

/** Freeze the announced cut in rank order. Alternates cannot replace a subsequent withdrawal. */
export function recordEventCut(
  event: StandardEvent,
  ranked: readonly string[],
  options: { afterSwiss?: boolean } = {},
): StandardEvent {
  if (
    event.phase !== "started" ||
    event.cutRanks ||
    (event.finalSwissRound !== undefined && (event.round ?? 1) < event.finalSwissRound) ||
    !ranked.length ||
    new Set(ranked).size !== ranked.length ||
    ranked.some((id) => !event.entrants.some((e) => e.id === id && !e.drop))
  )
    throw Error("Provide the active ranked qualifiers for the cut");
  return {
    ...event,
    ...(options.afterSwiss && { finalSwissRound: event.round ?? 1 }),
    cutRanks: [...ranked],
  };
}

/** 414.4 and 703.8.d. Issue the match loss even when the absentee reports in time. */
export function recordMatchAbsence(
  event: StandardEvent,
  match: MatchState,
  seat: PlayerId,
  reported: boolean,
): { event: StandardEvent; match: MatchState };
export function recordMatchAbsence(
  event: StandardEvent,
  match: LimitedSeries,
  seat: PlayerId,
  reported: boolean,
): { event: StandardEvent; match: LimitedSeries };
export function recordMatchAbsence(
  event: StandardEvent,
  match: MatchState | LimitedSeries,
  seat: PlayerId,
  reported: boolean,
): { event: StandardEvent; match: MatchState | LimitedSeries } {
  const player = match.eventSeats?.[seat === "p1" ? 0 : 1];
  if (
    event.phase !== "started" ||
    !event.id ||
    event.id !== match.eventId ||
    (event.round ?? 1) !== (match.eventRound ?? 1) ||
    !event.entrants.some((e) => e.id === player) ||
    !player ||
    (seat !== "p1" && seat !== "p2") ||
    typeof reported !== "boolean"
  )
    throw Error("Choose an absent entrant in the current round");
  let ended: MatchState | LimitedSeries;
  if ("registered" in match) {
    const result = adjudicateMatch(match, { type: "absence", player: seat });
    if (!result.ok) throw Error(result.error);
    ended = result.state;
  } else {
    if (match.games || (match.phase !== "select" && match.phase !== "revealed"))
      throw Error("Record absence before the match is played");
    ended = {
      ...match,
      phase: "finished",
      winner: seat === "p1" ? "p2" : "p1",
      matchConclusion: "absence",
      awaitingRoundStart: undefined,
      maySideboard: false,
    };
  }
  return { event: reported ? event : recordEventDrop(event, player, "absence"), match: ended };
}

/** A later timely report preserves eligibility; the recorded match loss stands. */
export function reportEventAbsence(event: StandardEvent, player: string): StandardEvent {
  const drop = event.entrants.find((e) => e.id === player)?.drop;
  if (!drop || drop.reason !== "absence" || drop.round !== (event.round ?? 1) || event.cutRanks)
    throw Error("Choose an unreported absence before the following round");
  return clearDrop(event, player);
}

/** Generate a high-versus-low first round from the announced cut (202.2.b, 414.6).
 * The cut determines bracket size. Vacancies go to the highest remaining seeds.
 * Organizers using another seeded layout can supply it to postInitialCutPairings.
 */
export function postSeededCutPairings(
  event: StandardEvent,
  round?: number,
  tableNumbers?: readonly number[],
): StandardEvent {
  const ranked = event.cutRanks;
  if (!ranked) throw Error("Record ranked qualifiers before generating the playoff draw");
  const entrants = new Set(
    event.entrants.filter((entrant) => !entrant.drop).map((entrant) => entrant.id),
  );
  const seeds = ranked.filter((id) => entrants.has(id));
  const bracketSize = 2 ** Math.ceil(Math.log2(ranked.length));
  const byeCount = Math.min(seeds.length, bracketSize - seeds.length);
  const tables: [string, string][] = [];
  for (let high = byeCount, low = seeds.length - 1; high < low; high++, low--)
    tables.push([seeds[high], seeds[low]]);
  const byes = seeds.length === 1 ? seeds : seeds.slice(0, byeCount);
  return postInitialCutPairings(event, tables, byes, round, tableNumbers);
}

/** Scorekeeper posts the first cut round. Later drops leave these assignments in place. */
export function postInitialCutPairings(
  event: StandardEvent,
  tables: readonly (readonly [string, string])[],
  byes: readonly string[],
  round = event.finalSwissRound === undefined ? (event.round ?? 1) : event.finalSwissRound + 1,
  tableNumbers?: readonly number[],
): StandardEvent {
  const ranked = event.cutRanks;
  if (!ranked || event.initialCutPairings)
    throw Error("Post the initial cut pairings once after the cut");
  if (round !== (event.round ?? 1) && round !== (event.round ?? 1) + 1)
    throw Error("Post pairings for the current or upcoming round");
  if (event.finalSwissRound !== undefined && round <= event.finalSwissRound)
    throw Error("Post the cut after the final Swiss round");
  const active = ranked.filter((id) => event.entrants.some((e) => e.id === id && !e.drop));
  const assigned = [...tables.flat(), ...byes];
  if (
    tables.some((t) => t.length !== 2) ||
    assigned.length !== active.length ||
    new Set(assigned).size !== active.length ||
    assigned.some((id) => !active.includes(id))
  )
    throw Error("Assign each remaining qualifier exactly once");
  if (active.length < ranked.length) validateWithdrawalByes(ranked.length, active, byes);
  const posted = venueDraw(round, tables, byes, tableNumbers);
  return {
    ...event,
    seatedBeforeRound: retainSeatedEntrants(event, posted),
    initialCutPairings: posted,
  };
}

/** 703.8.a–c. Scorekeeper reports elapsed round time and the actual extension issued by the judge. */
export function recordLateArrival(
  event: StandardEvent,
  match: MatchState,
  player: PlayerId,
  report: {
    id: string;
    elapsedMs: number;
    extensionMs: number;
  },
): TournamentRulingResult {
  const { elapsedMs, extensionMs } = report;
  if (
    (match.eventRound ?? 1) !== (event.round ?? 1) ||
    match.phase === "playing" ||
    match.results.some((r) => r.reason !== "gameLoss") ||
    match.lateArrivals?.some((r) => r.player === player)
  )
    throw Error("Record one arrival per entrant before play in the current round");
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs <= 0)
    throw Error("Report a positive elapsed round time");
  const excused = match.judgeRulings?.some(
    (r) =>
      r.caller === player &&
      r.attendanceBreak?.window === "beforeRoundClock" &&
      elapsedMs <= r.attendanceBreak.durationMs,
  );
  const loss = elapsedMs > 600_000;
  if (
    !Number.isSafeInteger(extensionMs) ||
    (loss || excused ? extensionMs !== 0 : extensionMs <= 0) ||
    !Number.isSafeInteger(matchExtensionMs(match) + extensionMs)
  )
    throw Error("Report the time extension issued for this arrival");
  const assessment = excused
    ? "none"
    : loss
      ? "matchLoss"
      : elapsedMs > 120_000 && event.level !== "casual"
        ? "upgradedWarning"
        : "warning";
  const result = recordTournamentRuling(event, match, player, report.id, "lateArrival", assessment);
  return {
    ...result,
    match: {
      ...result.match,
      lateArrivals: [...(result.match.lateArrivals ?? []), { player, elapsedMs, extensionMs }],
    },
  };
}
