import { adjudicateMatch, type MatchState } from "./match.ts";
import { upgradesEventWarning } from "./event-eligibility.ts";
import { triggerWasForgotten, type TriggerAcknowledgement } from "./trigger-acknowledgement.ts";
import { random } from "./random.ts";
import { hiddenCapacity, keyword } from "./queries.ts";
import { relocate } from "./runtime.ts";
import type { GameState, Location, PlayerId, TargetRef } from "./types.ts";
import type { StandardEvent } from "./standard-event.ts";

interface RecoveredFacedownCard {
  card: TargetRef;
  location: Location;
  hiddenTurn: number;
}

interface IllegalFacedownAddition {
  gameNumber: number;
  card: TargetRef;
  originalZone: "hand" | "champion";
  discovery: "immediateSelfReport" | "afterFurtherActions" | "unknownCardAdded";
}

type Advantage = "obvious" | "ambiguous" | "none";
type OrdinaryWarning =
  | "lookingAtExtraCards"
  | "channelingTooManyRunes"
  | "mispayment"
  | "lookingAtSecretInformation"
  | "lookingAtOpponentPrivateInformation"
  | "drawingExtraCards"
  | "mulliganProcedureError"
  | "generalError";
type AdvantageError = "missedDraw" | "tooFewRunes" | "overpayment" | "forgotToReady";
export type GameplayFinding =
  | { category: OrdinaryWarning }
  | {
      category: "facedownCardError";
      addition?: never;
      /** Judge reconstruction of an illegal departure under tournament rule 702.13.d. */
      removal?: {
        gameNumber: number;
        incidentTurn: number;
        recovered: null | RecoveredFacedownCard;
      };
    }
  | { category: "facedownCardError"; addition: IllegalFacedownAddition; removal?: never }
  | { category: AdvantageError; advantage: Advantage }
  | {
      category: "missedTrigger";
      mandatory: boolean;
      advantage: Advantage;
      acknowledgement?: TriggerAcknowledgement;
    }
  | { category: "missedScore" }
  | {
      category: "failureToMaintain";
      overlooked: "beneficialTrigger" | "holdOrConquerScore" | "otherGameplayError";
      calledImmediately: boolean;
      headJudgeOrdersGameLoss?: boolean;
    };

export interface GameplayIncident {
  id: string;
  entrant: string;
  finding: GameplayFinding;
  penalty: "none" | "warning" | "gameLoss";
}

function initialPenalty(finding: GameplayFinding): GameplayIncident["penalty"] {
  switch (finding.category) {
    case "failureToMaintain":
      if (finding.calledImmediately || finding.overlooked === "beneficialTrigger") return "none";
      return finding.headJudgeOrdersGameLoss ? "gameLoss" : "warning";
    case "facedownCardError":
      return "warning";
    case "missedScore":
      return "none";
    case "missedTrigger":
      return finding.mandatory && finding.advantage === "obvious" ? "warning" : "none";
    case "missedDraw":
    case "tooFewRunes":
    case "overpayment":
    case "forgotToReady":
      return finding.advantage === "obvious" ? "warning" : "none";
    case "lookingAtExtraCards":
    case "channelingTooManyRunes":
    case "mispayment":
    case "lookingAtSecretInformation":
    case "lookingAtOpponentPrivateInformation":
    case "drawingExtraCards":
    case "mulliganProcedureError":
    case "generalError":
      return "warning";
    default:
      throw new Error("Unknown gameplay finding");
  }
}

function restoreFacedownCard(
  game: GameState,
  recovered: RecoveredFacedownCard,
  incidentTurn: number,
): GameState {
  const { card: ref, location, hiddenTurn } = recovered;
  const card = game.cards[ref.id];
  if (
    !card ||
    card.version !== ref.version ||
    !Number.isInteger(hiddenTurn) ||
    hiddenTurn < 1 ||
    hiddenTurn > incidentTurn
  )
    throw new Error("Identify the recovered card and its original hide turn");
  // A physical table can be corrected while the digital record is already accurate.
  if (!(card.zone === "hidden" && card.location === location && card.hiddenTurn === hiddenTurn)) {
    if (
      (card.zone !== "hand" && card.zone !== "deck") ||
      game.suspendedAction ||
      !game.players[card.owner][card.zone].includes(card.id) ||
      Object.values(game.cards).filter((c) => c.zone === "hidden" && c.location === location)
        .length >= hiddenCapacity(game, card.owner, location)
    )
      throw new Error("Unable to restore this card to its original hidden slot");
    const next = structuredClone(game);
    relocate(next, next.cards[card.id], "hidden", location);
    next.cards[card.id].hiddenTurn = hiddenTurn;
    return next;
  }
  return game;
}

/** Rule 702.13.c. Discovery circumstances are findings of the table judge. */
function correctFacedownAddition(
  match: MatchState,
  player: PlayerId,
  addition: IllegalFacedownAddition,
  penalty: GameplayIncident["penalty"],
): GameState | undefined {
  const game = match.game;
  if (!game || match.phase !== "playing" || addition.gameNumber !== match.results.length + 1)
    throw new Error("Choose the current game");
  const card = game.cards[addition.card.id];
  if (
    !card ||
    card.version !== addition.card.version ||
    card.zone !== "hidden" ||
    card.controller !== player ||
    card.owner !== player ||
    !card.location ||
    card.hiddenTurn === undefined ||
    (addition.originalZone === "champion" && game.players[player].chosenChampion !== card.id)
  )
    throw new Error("Identify the illegally added facedown card and its original zone");
  if (penalty === "gameLoss" || addition.discovery === "unknownCardAdded") return;
  if (game.suspendedAction)
    throw new Error("Resolve the pending action before correcting its state");
  const next = structuredClone(game);
  relocate(next, next.cards[card.id], addition.originalZone);
  if (addition.discovery === "immediateSelfReport") return next;
  const candidates = Object.values(next.cards).filter(
    (candidate) =>
      candidate.owner === player &&
      candidate.zone === addition.originalZone &&
      candidate.id !== card.id &&
      keyword(next, candidate, "hidden") > 0,
  );
  const occupied = Object.values(next.cards).filter(
    (c) => c.zone === "hidden" && c.location === card.location,
  ).length;
  if (!candidates.length || occupied >= hiddenCapacity(next, player, card.location)) return;
  const replacement = candidates[Math.floor(random(next) * candidates.length)];
  relocate(next, replacement, "hidden", card.location);
  replacement.hiddenTurn = card.hiddenTurn;
  return next;
}

/** Trusted judge finding. The caller persists the returned event and match together. */
export function assessGameplayIncident(
  event: StandardEvent,
  match: MatchState,
  player: PlayerId,
  id: string,
  finding: GameplayFinding,
): { event: StandardEvent; match: MatchState } {
  if (
    event.phase !== "started" ||
    !event.id ||
    match.eventId !== event.id ||
    !match.eventSeats ||
    match.phase === "finished" ||
    !["p1", "p2"].includes(player)
  )
    throw new Error("Choose an active pairing from this event");
  const entrant = match.eventSeats[player === "p1" ? 0 : 1];
  const incidents = event.gameplayIncidents ?? [];
  if (!id.trim() || incidents.some((record) => record.id === id))
    throw new Error("Provide a new event incident ID");
  if (
    finding.category === "missedTrigger" &&
    finding.acknowledgement &&
    !triggerWasForgotten(player, finding.acknowledgement)
  )
    throw new Error("The observations do not establish a missed trigger");
  let penalty = initialPenalty(finding);
  if (penalty === "warning" && finding.category !== "failureToMaintain") {
    const previous = incidents.filter(
      (record) =>
        record.entrant === entrant &&
        record.penalty !== "none" &&
        record.finding.category !== "failureToMaintain",
    );
    const same = previous.filter((record) => record.finding.category === finding.category).length;
    if (upgradesEventWarning(event.level, same, previous.length)) penalty = "gameLoss";
  }
  if (finding.category === "facedownCardError" && finding.removal) {
    const { gameNumber, incidentTurn, recovered } = finding.removal;
    const game = match.game;
    if (
      match.phase !== "playing" ||
      !game ||
      gameNumber !== match.results.length + 1 ||
      !Number.isInteger(incidentTurn) ||
      incidentTurn < 1 ||
      incidentTurn > game.turn
    )
      throw new Error("Choose a turn in the current game");
    if (incidentTurn !== game.turn || !recovered) penalty = "gameLoss";
    else if (penalty === "warning")
      match = { ...match, game: restoreFacedownCard(game, recovered, incidentTurn) };
  }
  if (finding.category === "facedownCardError" && finding.addition) {
    const corrected = correctFacedownAddition(match, player, finding.addition, penalty);
    if (corrected) match = { ...match, game: corrected };
    else penalty = "gameLoss";
  }
  if (penalty === "gameLoss") {
    const result = adjudicateMatch(match, { type: "gameLoss", loser: player });
    if (!result.ok) throw new Error(result.error);
    match = result.state;
  }
  const record = { id, entrant, finding: structuredClone(finding), penalty };
  return { event: { ...event, gameplayIncidents: [...incidents, record] }, match };
}
