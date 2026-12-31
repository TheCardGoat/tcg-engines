import {
  mayUseTournamentDevice,
  type DeviceUse,
  adjudicateMatch,
  type MatchState,
  type MatchAdjudication,
} from "./match.ts";
import type { StandardEvent } from "./standard-event.ts";
import { upgradesEventWarning } from "./event-eligibility.ts";
import type { PlayerId } from "./types.ts";

type TournamentWarningCategory =
  | "lateArrival"
  | "outsideAssistance"
  | "slowPlay"
  | "deckPresentation"
  | "communicationViolation"
  | "markedCards";
type Penalty = "none" | "warning" | "gameLoss" | "matchLoss";

export interface TournamentIncident {
  id: string;
  entrant: string;
  category: TournamentWarningCategory;
  initial: Penalty;
  penalty: Penalty;
}

export interface TournamentRulingResult {
  event: StandardEvent;
  match: MatchState;
  incident: TournamentIncident;
}

/** Trusted judge boundary. Track 703 warnings separately from game play errors across all pairings. */
export function recordTournamentRuling(
  event: StandardEvent,
  match: MatchState,
  player: PlayerId,
  id: string,
  category: TournamentWarningCategory,
  assessment: Penalty | "upgradedWarning",
): TournamentRulingResult {
  if (
    event.phase !== "started" ||
    !event.id ||
    !event.level ||
    event.id !== match.eventId ||
    match.phase === "finished" ||
    !match.eventSeats ||
    !["p1", "p2"].includes(player)
  )
    throw new Error("Choose an active pairing from this event");
  const incidents = event.tournamentIncidents ?? [];
  if (
    !id.trim() ||
    incidents.some((incident) => incident.id === id) ||
    event.conductIncidents?.some((i) => i.id === id)
  )
    throw new Error("Provide a new tournament incident ID");
  const entrant = match.eventSeats[player === "p1" ? 0 : 1];
  const initial = assessment === "upgradedWarning" ? "warning" : assessment;
  let penalty: Penalty = assessment === "upgradedWarning" ? "gameLoss" : initial;
  if (initial === "warning") {
    const previous = incidents.filter(
      (record) => record.entrant === entrant && record.initial === "warning",
    );
    const same = previous.filter((record) => record.category === category).length;
    if (upgradesEventWarning(event.level, same, previous.length)) penalty = "gameLoss";
  }
  if (penalty === "matchLoss" && category !== "lateArrival" && category !== "outsideAssistance")
    throw Error("Choose a supported match-loss ruling");
  if (penalty === "gameLoss" || penalty === "matchLoss") {
    const result = adjudicateMatch(
      match,
      penalty === "matchLoss"
        ? category === "outsideAssistance"
          ? { type: "conductMatchLoss", player, reason: "outsideAssistance" }
          : { type: "lateMatchLoss", player }
        : { type: "gameLoss", loser: player },
    );
    if (!result.ok) throw Error(result.error);
    match = result.state;
  }
  const incident: TournamentIncident = { id, entrant, category, initial, penalty };
  return { event: { ...event, tournamentIncidents: [...incidents, incident] }, match, incident };
}

/** Apply the event warning and the 703.4.b remedy as one decision. An upgraded loss ends the game. */
export function adjudicateEventMissingChampion(
  event: StandardEvent,
  match: MatchState,
  id: string,
  command: Extract<MatchAdjudication, { type: "missingChosenChampion" }>,
): TournamentRulingResult {
  const restored = adjudicateMatch(match, command);
  if (!restored.ok) throw Error(restored.error);
  const ruling = recordTournamentRuling(
    event,
    match,
    command.player,
    id,
    "deckPresentation",
    "warning",
  );
  return {
    ...ruling,
    match: ruling.incident.penalty === "gameLoss" ? ruling.match : restored.state,
  };
}

/** Findings are made by an official after investigating the facts at the table. */
type ConductFinding =
  | "solicitedOutsideAdvice"
  | "authorizedPhysicalAssistance"
  | "timelyTeamDiscussion"
  | "slowTeamDiscussion"
  | "timelyManualLoop"
  | "slowManualLoop"
  | "declinedShortcutToUseTime"
  | "incorrectShortcutToUseTime"
  | "unchangedLoopWithOtherActions"
  | "wageredOnPlay"
  | "stoleProperty"
  | "attemptedTheft"
  | "liedToOfficial"
  | "engineeredErrorForRemedy"
  | "offeredBribe"
  | "entertainedBribe"
  | "acceptedBribe"
  | "reportedUnsolicitedBribe"
  | "sharedUnawardedPrizesUnconditionally"
  | "intentionalStalling"
  | "offeredImproperWinner"
  | "acceptedImproperWinner"
  | "knowinglyAttemptedImproperWinner"
  | "goadedImproperWinner";

type MinorFinding =
  | "disrespectedAttendee"
  | "scoutedResultsBeforeConcession"
  | "scoutedResultsBeforeDraw"
  | "leftSeatWithoutPermission"
  | "unsportingMinor"
  | "angleShooting";
type ConductReport = { id: string; authority: "floorJudge" | "headJudge" } & (
  | { finding: ConductFinding }
  | { finding: "intentionallyIgnoredTeammateError"; teammate: string }
  | { finding: "unsportingMajor"; ejectFromVenue?: boolean }
  | { finding: MinorFinding; escalateTo?: "gameLoss" | "matchLoss" | "disqualification" }
  | {
      finding: "receivedOutsideAdvice";
      response: "refusedByCallingJudge" | "didNotRefuse";
      maliciousDelivery?: boolean;
    }
  | { finding: "usedElectronicDevice"; use: DeviceUse }
);

export interface ConductIncident {
  id: string;
  entrant: string;
  round: number;
  finding: ConductFinding | MinorFinding | "unsportingMajor" | "intentionallyIgnoredTeammateError";
  teammate?: string;
  ejectedFromVenue?: true;
  category:
    | "wagering"
    | "theft"
    | "unsportingMajor"
    | "bribery"
    | "cheating"
    | "improperWinner"
    | "unsportingMinor"
    | "angleShooting";
  penalty: "warning" | "gameLoss" | "matchLoss" | "disqualification";
  investigation?: "opened";
}

/** 703.9. Apply one unsolicited-advice ruling across two active individual pairings. */
export function adjudicateCompetingSpectatorAdvice(
  event: StandardEvent,
  recipient: { match: MatchState; player: PlayerId },
  spectator: { match: MatchState; player: PlayerId },
  report: {
    id: string;
    authority: "floorJudge" | "headJudge";
    response: "refusedByCallingJudge" | "didNotRefuse";
  },
) {
  const seats = spectator.match.eventSeats;
  const provider = seats?.[spectator.player === "p1" ? 0 : 1];
  if (
    !provider ||
    spectator.match.eventId !== event.id ||
    (spectator.match.eventRound ?? 1) !== (event.round ?? 1) ||
    !event.entrants.some((entry) => entry.id === provider && !entry.drop) ||
    seats?.some((id) => recipient.match.eventSeats?.includes(id))
  )
    throw Error("Choose a competing spectator from a separate current pairing");
  const received = adjudicateEventConduct(event, recipient.match, recipient.player, {
    id: report.id,
    authority: report.authority,
    finding: "receivedOutsideAdvice",
    response: report.response,
  });
  const ruling = received.incident;
  if (!ruling || !("initial" in ruling)) throw Error("Expected an outside-assistance penalty");
  const provided = recordTournamentRuling(
    received.event,
    spectator.match,
    spectator.player,
    report.id + ":provider",
    "outsideAssistance",
    ruling.initial,
  );
  return { event: provided.event, recipientMatch: received.match, spectatorMatch: provided.match };
}

/** Apply a trusted conduct finding in the current individual Standard pairing. */
export function adjudicateEventConduct(
  event: StandardEvent,
  match: MatchState,
  player: PlayerId,
  report: ConductReport,
): { event: StandardEvent; match: MatchState; incident?: TournamentIncident | ConductIncident } {
  const { id, finding, authority } = report;
  const round = event.round ?? 1;
  const entrant = match.eventSeats?.[player === "p1" ? 0 : 1];
  if (
    event.phase !== "started" ||
    !event.id ||
    !event.level ||
    event.id !== match.eventId ||
    (match.eventRound ?? 1) !== round ||
    !["p1", "p2"].includes(player) ||
    !entrant ||
    !event.entrants.some((e) => e.id === entrant) ||
    (authority !== "floorJudge" && authority !== "headJudge")
  )
    throw Error("Choose a current event pairing and a tournament judge");
  if (
    !id.trim() ||
    event.tournamentIncidents?.some((i) => i.id === id) ||
    event.conductIncidents?.some((i) => i.id === id)
  )
    throw Error("Provide a new tournament incident ID");
  if (
    finding === "authorizedPhysicalAssistance" ||
    finding === "timelyManualLoop" ||
    finding === "timelyTeamDiscussion" ||
    finding === "reportedUnsolicitedBribe" ||
    finding === "sharedUnawardedPrizesUnconditionally"
  )
    return { event, match };
  if (finding === "slowManualLoop" || finding === "slowTeamDiscussion")
    return recordTournamentRuling(event, match, player, id, "slowPlay", "warning");
  if (report.finding === "receivedOutsideAdvice") {
    if (report.response !== "refusedByCallingJudge" && report.response !== "didNotRefuse")
      throw Error("Record how the recipient responded to the advice");
    if (report.maliciousDelivery) {
      if (authority !== "headJudge") throw Error("Refer malicious delivery to the head judge");
      return { event, match };
    }
    return recordTournamentRuling(
      event,
      match,
      player,
      id,
      "outsideAssistance",
      report.response === "refusedByCallingJudge" ? "warning" : "matchLoss",
    );
  }
  if (report.finding === "usedElectronicDevice") {
    if (!["noteSheet", "score", "strategy", "other"].includes(report.use))
      throw Error("Identify the use of the device");
    if (mayUseTournamentDevice("match", event.level, report.use, match.deviceRulings))
      return { event, match };
    return recordTournamentRuling(event, match, player, id, "outsideAssistance", "warning");
  }
  let penalty: ConductIncident["penalty"];
  let category: ConductIncident["category"];
  switch (finding) {
    case "scoutedResultsBeforeDraw":
    case "scoutedResultsBeforeConcession":
    case "leftSeatWithoutPermission":
    case "disrespectedAttendee":
    case "unsportingMinor":
    case "angleShooting": {
      category = finding === "angleShooting" ? "angleShooting" : "unsportingMinor";
      const repeated = event.conductIncidents?.some(
        (i) => i.entrant === entrant && i.category === category,
      );
      penalty = repeated ? "gameLoss" : "warning";
      if (report.escalateTo !== undefined) {
        if (
          authority !== "headJudge" ||
          !["gameLoss", "matchLoss", "disqualification"].includes(report.escalateTo)
        )
          throw Error("Refer a discretionary penalty increase to the head judge");
        penalty = report.escalateTo;
      }
      break;
    }
    case "wageredOnPlay":
      category = "wagering";
      penalty = "disqualification";
      break;
    case "stoleProperty":
    case "attemptedTheft":
      category = "theft";
      penalty = "disqualification";
      break;
    case "unsportingMajor":
      category = "unsportingMajor";
      penalty = "disqualification";
      break;
    case "offeredBribe":
    case "entertainedBribe":
    case "acceptedBribe":
      category = "bribery";
      penalty = "matchLoss";
      break;
    case "offeredImproperWinner":
    case "acceptedImproperWinner":
      category = "improperWinner";
      penalty = event.level === "professional" ? "disqualification" : "matchLoss";
      break;
    case "declinedShortcutToUseTime":
    case "incorrectShortcutToUseTime":
    case "unchangedLoopWithOtherActions":
    case "solicitedOutsideAdvice":
    case "intentionallyIgnoredTeammateError":
    case "liedToOfficial":
    case "engineeredErrorForRemedy":
    case "intentionalStalling":
    case "knowinglyAttemptedImproperWinner":
    case "goadedImproperWinner":
      category = "cheating";
      penalty = "disqualification";
      break;
    default:
      throw Error("Unknown conduct finding");
  }
  const dq = penalty === "disqualification";
  if (dq && authority !== "headJudge") throw Error("Refer disqualification to the head judge");
  if (match.phase === "finished" && !dq && penalty !== "warning")
    throw Error("Apply this loss to the next active pairing");
  if (penalty !== "warning" && match.phase !== "finished") {
    const result = adjudicateMatch(
      match,
      penalty === "gameLoss"
        ? { type: "gameLoss", loser: player }
        : {
            type: "conductMatchLoss",
            player,
            reason: dq
              ? "disqualification"
              : category === "improperWinner"
                ? "improperWinner"
                : "unsportingConduct",
          },
    );
    if (!result.ok) throw Error(result.error);
    match = result.state;
  }
  const incident: ConductIncident = {
    id,
    entrant,
    round,
    finding,
    category,
    penalty,
    ...(report.finding === "unsportingMajor" &&
      report.ejectFromVenue && { ejectedFromVenue: true as const }),
    ...(report.finding === "intentionallyIgnoredTeammateError" && { teammate: report.teammate }),
    ...(dq && { investigation: "opened" as const }),
  };
  return {
    match,
    incident,
    event: {
      ...event,
      conductIncidents: [...(event.conductIncidents ?? []), incident],
      ...(dq && { entrants: event.entrants.filter((e) => e.id !== entrant) }),
    },
  };
}
