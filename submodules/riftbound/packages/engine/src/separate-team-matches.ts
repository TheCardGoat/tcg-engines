import { adjudicateEventConduct } from "./tournament-error.ts";
import { applyMatchAction, adjudicateMatch, projectMatch } from "./match.ts";
import type { MatchAction, MatchAdjudication, MatchState } from "./match.ts";
import { createStandardEventMatch } from "./standard-event.ts";
import type { StandardEvent } from "./standard-event.ts";

interface SeparateTable {
  seats: readonly [string, string];
  match: MatchState;
  informedObservers: string[];
}

export interface SeparateTeamRound {
  teams: readonly (readonly string[])[];
  tables: SeparateTable[];
  formatAllowsCommunication: boolean;
  disqualified?: string[];
  messages: { sender: string; recipient: string; text?: string; shownHand?: string[] }[];
}

/** Tournament 507 applies across separate matches. Each table retains its own duel reducer. */
export function createSeparateTeamRound(
  event: StandardEvent,
  teams: readonly (readonly string[])[],
  pairings: readonly {
    seats: readonly [string, string];
    config: Parameters<typeof createStandardEventMatch>[2];
  }[],
  formatAllowsCommunication = true,
): SeparateTeamRound {
  if (event.phase !== "started") throw new Error("Start the event before pairing players");
  const roster = teams.flat();
  if (
    new Set(roster).size !== roster.length ||
    roster.some((id) => !event.entrants.some((e) => e.id === id))
  )
    throw new Error("Assign each team member to exactly one registered team");
  const paired = pairings.flatMap((p) => p.seats);
  if (new Set(paired).size !== paired.length || paired.some((id) => !roster.includes(id)))
    throw new Error("Each paired player needs a team and a single table");
  return {
    teams: teams.map((team) => [...team]),
    formatAllowsCommunication,
    messages: [],
    tables: pairings.map(({ seats, config }) => ({
      seats: [...seats],
      match: createStandardEventMatch(event, seats, config),
      informedObservers: [],
    })),
  };
}

function tableFor(round: SeparateTeamRound, player: string) {
  const table = round.tables.find((t) => t.seats.includes(player));
  if (!table) throw new Error("Player has no match this round");
  return table;
}
function updateTable(
  round: SeparateTeamRound,
  table: SeparateTable,
  update: Partial<SeparateTable>,
): SeparateTeamRound {
  return { ...round, tables: round.tables.map((t) => (t === table ? { ...t, ...update } : t)) };
}

export function playSeparateTeamMatch(
  round: SeparateTeamRound,
  player: string,
  action: MatchAction,
) {
  const table = tableFor(round, player);
  const result = applyMatchAction(table.match, table.seats[0] === player ? "p1" : "p2", action);
  if (!result.ok) throw new Error(result.error);
  return updateTable(round, table, { match: result.state });
}

/** Trusted official entry point for the identified player's table. */
export function adjudicateSeparateTeamMatch(
  round: SeparateTeamRound,
  player: string,
  command: MatchAdjudication,
) {
  const table = tableFor(round, player);
  const result = adjudicateMatch(table.match, command);
  if (!result.ok) throw new Error(result.error);
  return updateTable(round, table, { match: result.state });
}

/** Apply a judge's finding to the responsible entrant and retain the other tables. */
export function adjudicateSeparateTeamConduct(
  event: StandardEvent,
  round: SeparateTeamRound,
  player: string,
  report: Parameters<typeof adjudicateEventConduct>[3],
) {
  const table = tableFor(round, player);
  if (report.finding === "intentionallyIgnoredTeammateError")
    requireObservedTeammate(round, player, report.teammate);
  const seat = table.seats[0] === player ? "p1" : "p2";
  const result = adjudicateEventConduct(event, table.match, seat, report);
  const updated =
    result.match === table.match ? round : updateTable(round, table, { match: result.match });
  return {
    event: result.event,
    round:
      result.incident?.penalty === "disqualification"
        ? { ...updated, disqualified: [...(updated.disqualified ?? []), player] }
        : updated,
    incident: result.incident,
  };
}

/** Trusted report of what an observer learned, including information acquired away from the table. */
export function recordSeparateMatchInformation(
  round: SeparateTeamRound,
  observer: string,
  participant: string,
  privacy: "public" | "derived" | "private" | "secret",
) {
  const table = tableFor(round, participant);
  if (!round.teams.some((team) => team.includes(observer)) || table.seats.includes(observer))
    throw new Error("Choose an observer outside this match");
  if (privacy === "public" || privacy === "derived" || table.match.phase === "finished")
    return round;
  if (privacy !== "private" && privacy !== "secret") throw new Error("Unknown information type");
  if (table.informedObservers.includes(observer)) return round;
  return updateTable(round, table, { informedObservers: [...table.informedObservers, observer] });
}

export function canCommunicateAcrossMatches(
  round: SeparateTeamRound,
  sender: string,
  recipient: string,
): boolean {
  if (
    !round.formatAllowsCommunication ||
    round.disqualified?.includes(sender) ||
    round.disqualified?.includes(recipient) ||
    sender === recipient ||
    !round.teams.some((team) => team.includes(sender) && team.includes(recipient))
  )
    return false;
  return !round.tables.some(
    (t) =>
      t.match.phase !== "finished" &&
      ((t.seats.includes(sender) &&
        (t.seats.includes(recipient) || t.informedObservers.includes(recipient))) ||
        (t.seats.includes(recipient) && t.informedObservers.includes(sender))),
  );
}

export function communicateAcrossMatches(
  round: SeparateTeamRound,
  sender: string,
  recipient: string,
  text: string,
): SeparateTeamRound {
  if (!canCommunicateAcrossMatches(round, sender, recipient))
    throw new Error("Team communication unavailable");
  if (!text.trim()) throw new Error("Provide a message");
  return { ...round, messages: [...round.messages, { sender, recipient, text }] };
}

function requireObservedTeammate(round: SeparateTeamRound, reporter: string, teammate: string) {
  const table = tableFor(round, teammate);
  if (
    table.seats.includes(reporter) ||
    !round.teams.some((team) => team.includes(reporter) && team.includes(teammate))
  )
    throw Error("Identify a teammate at another table");
}

/** 204.7.d.1: report an observed violation to an official even when direct team contact is restricted. */
export function reportTeammateMatchIssue(
  round: SeparateTeamRound,
  reporter: string,
  teammate: string,
  issue: string,
  requestPause = false,
) {
  requireObservedTeammate(round, reporter, teammate);
  return adjudicateSeparateTeamMatch(round, teammate, {
    type: "recordSpectatorAlert",
    reporter,
    issue,
    requestPause,
  });
}

/** A direct showing supplies actual private information and restricts subsequent contact immediately. */
export function showHandAcrossMatches(
  round: SeparateTeamRound,
  sender: string,
  recipient: string,
): SeparateTeamRound {
  if (!canCommunicateAcrossMatches(round, sender, recipient))
    throw new Error("Team communication unavailable");
  const { match, seats } = tableFor(round, sender);
  const game = match.game;
  if (match.phase !== "playing" || !game) throw new Error("No current hand to show");
  const hand = game.players[seats[0] === sender ? "p1" : "p2"].hand;
  const shownHand = hand.map((id) => game.cards[id].cardId);
  const updated = hand.length
    ? recordSeparateMatchInformation(round, recipient, sender, "private")
    : round;
  return { ...updated, messages: [...updated.messages, { sender, recipient, shownHand }] };
}

export function projectSeparateTeamRound(
  round: SeparateTeamRound,
  viewer: string,
): {
  match: ReturnType<typeof projectMatch> | undefined;
  availableTeammates: string[];
  messages: SeparateTeamRound["messages"];
} {
  const team = round.teams.find((t) => t.includes(viewer));
  if (!team) throw new Error("Unknown team member");
  const table = round.tables.find((t) => t.seats.includes(viewer));
  return {
    match: table && projectMatch(table.match, table.seats[0] === viewer ? "p1" : "p2"),
    availableTeammates: team.filter((p) => canCommunicateAcrossMatches(round, viewer, p)),
    messages: round.messages
      .filter((m) => m.sender === viewer || m.recipient === viewer)
      .map((m) => structuredClone(m)),
  };
}
