import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { MatchState } from "./match.ts";
import type { StandardEvent } from "./standard-event.ts";
import { recordTournamentRuling, type TournamentRulingResult } from "./tournament-error.ts";
import type { DeckList, PlayerId } from "./types.ts";

export interface MarkInspection {
  sleeved: boolean;
  inspectedInSleeve: boolean;
  identifiableWithoutSeeingFace: boolean;
}

/** 423.2–3. The judge assesses the physical card in the condition in which it is played. */
export function isMarkedCard(inspection: MarkInspection): boolean {
  if (
    typeof inspection.sleeved !== "boolean" ||
    inspection.sleeved !== inspection.inspectedInSleeve
  )
    throw Error("Inspect the card as played, with its current sleeves");
  if (typeof inspection.identifiableWithoutSeeingFace !== "boolean")
    throw Error("Determine whether the face-down card can be identified");
  return inspection.identifiableWithoutSeeingFace;
}

type Remedy = "removeSleeves" | "replaceSleeve" | "replaceCard";
export type CardCorrection = {
  id: string;
  entrant: string;
  cardId: string;
  remedy: Remedy;
  deadline: "immediate" | "beforeNextRound";
} & ({ scope: "match"; section: keyof DeckList; slot: number } | { scope: "event" });
interface InspectionReport {
  id: string;
  section: keyof DeckList;
  slot: number;
  observation: MarkInspection;
  instruction?: Pick<CardCorrection, "remedy" | "deadline">;
}

/** Trusted judges report physical findings, subject to the head judge's final determination. */
export function inspectMatchCard(
  event: StandardEvent,
  match: MatchState,
  player: PlayerId,
  report: InspectionReport,
): TournamentRulingResult {
  if (event.cardCorrections?.some((c) => c.id === report.id))
    throw Error("Provide a new tournament incident ID");
  const section = match.decks[player][report.section];
  const cardId =
    typeof section === "string"
      ? report.slot === 0
        ? section
        : undefined
      : section?.[report.slot];
  if (!Number.isSafeInteger(report.slot) || !cardId)
    throw Error("Identify the presented deck slot");
  const marked = isMarkedCard(report.observation);
  const order = report.instruction;
  if (order) {
    if (
      !["immediate", "beforeNextRound"].includes(order.deadline) ||
      !["removeSleeves", "replaceSleeve", "replaceCard"].includes(order.remedy)
    )
      throw Error("Identify the judge's remedy and deadline");
    if (order.remedy !== "replaceCard" && !report.observation.sleeved)
      throw Error("The card has no sleeve to remove or replace");
  }
  const ruling = recordTournamentRuling(
    event,
    match,
    player,
    report.id,
    "markedCards",
    marked ? "warning" : "none",
  );
  if (!order) return ruling;
  const correction: CardCorrection = {
    id: report.id,
    entrant: ruling.incident.entrant,
    scope: "match",
    section: report.section,
    slot: report.slot,
    cardId,
    ...order,
  };
  return {
    ...ruling,
    event: {
      ...ruling.event,
      cardCorrections: [...(ruling.event.cardCorrections ?? []), correction],
    },
    match: {
      ...ruling.match,
      physicalCorrections: [
        ...(ruling.match.physicalCorrections ?? []),
        { id: report.id, deadline: order.deadline },
      ],
    },
  };
}

/** Judge confirms the physical instruction against a fresh inspection. Keep the digital game intact. */
export function confirmMatchCardCorrection(
  event: StandardEvent,
  match: MatchState,
  id: string,
  completed: { remedy: Remedy; observation: MarkInspection },
): { event: StandardEvent; match: MatchState } {
  const correction = event.cardCorrections?.find((c) => c.id === id);
  if (
    !event.id ||
    event.id !== match.eventId ||
    !match.physicalCorrections?.some((c) => c.id === id) ||
    !correction ||
    !match.eventSeats?.includes(correction.entrant)
  )
    throw Error("Choose a pending correction for this event pairing");
  verifyCorrection(correction, completed);
  return {
    event: { ...event, cardCorrections: event.cardCorrections?.filter((c) => c.id !== id) },
    match: {
      ...match,
      physicalCorrections: match.physicalCorrections.filter((item) => item.id !== id),
    },
  };
}

function verifyCorrection(
  correction: CardCorrection,
  completed: { remedy: Remedy; observation: MarkInspection },
) {
  if (
    completed.remedy !== correction.remedy ||
    (completed.remedy === "removeSleeves" && completed.observation.sleeved) ||
    (completed.remedy === "replaceSleeve" && !completed.observation.sleeved) ||
    isMarkedCard(completed.observation)
  )
    throw Error("Complete the judge's instruction and present an unmarked card");
}

/** Standalone 423.4 sleeve instruction during registration or between pairings. */
export function requireEventSleeveCorrection(
  event: StandardEvent,
  entrant: string,
  cardId: string,
  remedy: "removeSleeves" | "replaceSleeve",
  observation: MarkInspection,
): { event: StandardEvent; correction: CardCorrection } {
  if (!event.entrants.some((e) => e.id === entrant)) throw Error("Unknown event entrant");
  getGameplayCard(cardId);
  isMarkedCard(observation);
  if (!observation.sleeved || !["removeSleeves", "replaceSleeve"].includes(remedy))
    throw Error("Choose a sleeve to replace or remove");
  const correction: CardCorrection = {
    scope: "event",
    id: crypto.randomUUID(),
    entrant,
    cardId,
    remedy,
    deadline: "beforeNextRound",
  };
  return {
    correction,
    event: { ...event, cardCorrections: [...(event.cardCorrections ?? []), correction] },
  };
}

export function confirmEventSleeveCorrection(
  event: StandardEvent,
  id: string,
  completed: { remedy: Remedy; observation: MarkInspection },
): StandardEvent {
  const correction = event.cardCorrections?.find((c) => c.id === id && c.scope === "event");
  if (!correction) throw Error("Choose an outstanding event sleeve instruction");
  verifyCorrection(correction, completed);
  return { ...event, cardCorrections: event.cardCorrections?.filter((c) => c.id !== id) };
}
