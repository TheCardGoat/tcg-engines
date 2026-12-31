import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { MatchState } from "./match.ts";
import type { StandardEvent } from "./standard-event.ts";
import { recordTournamentRuling } from "./tournament-error.ts";
import type { PlayerId } from "./types.ts";

/** The judge identifies the physical steps in the legal game record and which decisions
 * could be affected by learning information from another step early (504.1–3). */
export interface TableSequence {
  gameNumber: number;
  steps: readonly { sequence: number; mayInform?: readonly number[] }[];
  tableOrder: readonly number[];
  understood: boolean;
  sameOutcome: boolean;
  /** Steps an opponent requests in normal order to allow a response. */
  requestedInOrder?: readonly number[];
}

export function reviewTableSequence(match: MatchState, report: TableSequence) {
  const game = match.game;
  if (
    !game ||
    match.phase !== "playing" ||
    match.policy !== "tournament" ||
    report.gameNumber !== match.results.length + 1
  )
    throw Error("Choose the current tournament game");
  const legal = report.steps.map((s) => s.sequence);
  const order = report.tableOrder;
  if (
    !legal.length ||
    legal.some(
      (n, i) =>
        !Number.isSafeInteger(n) ||
        game.events[n - 1]?.sequence !== n ||
        (i > 0 && n <= legal[i - 1]),
    ) ||
    report.steps.some((s) => s.mayInform?.some((n) => !legal.includes(n))) ||
    report.requestedInOrder?.some((n) => !legal.includes(n))
  )
    throw Error("Identify the steps in the legal game record");
  if (
    order.length !== legal.length ||
    new Set(order).size !== legal.length ||
    order.some((n) => !legal.includes(n))
  )
    throw Error("The table sequence omits or adds an action");
  if (!report.understood || !report.sameOutcome)
    return { decision: "useRulesOrder" as const, steps: legal };
  for (const step of report.steps) {
    if (
      step.mayInform?.some(
        (choice) => choice < step.sequence && order.indexOf(step.sequence) < order.indexOf(choice),
      )
    )
      return { decision: "prematureInformation" as const, steps: legal };
  }
  const requested = report.requestedInOrder;
  if (requested?.length)
    return {
      decision: "useRulesOrder" as const,
      steps: legal.filter((n) => requested.includes(n)),
    };
  return { decision: "accepted" as const, steps: [...order] };
}

/** The physical placement is a judge observation. The digital recycle has already resolved. */
export function assessRecyclePlacement(
  event: StandardEvent,
  match: MatchState,
  player: PlayerId,
  report: {
    id: string;
    gameNumber: number;
    sequence: number;
    placement: "bottomOfCorrectDeck" | "leftOnTable" | "wrongPile";
  },
) {
  const game = match.game;
  const recycled = game?.events[report.sequence - 1];
  if (
    !event.id ||
    event.id !== match.eventId ||
    event.phase !== "started" ||
    match.phase !== "playing" ||
    (event.round ?? 1) !== (match.eventRound ?? 1) ||
    report.gameNumber !== match.results.length + 1 ||
    recycled?.type !== "recycled" ||
    !recycled.player
  )
    throw Error("Identify the recycle in the current pairing");
  if (report.placement === "bottomOfCorrectDeck") return { event, match, correction: undefined };
  if (report.placement !== "leftOnTable" && report.placement !== "wrongPile")
    throw Error("Unknown physical recycle placement");
  const card = recycled.card && game?.cards[recycled.card];
  // Old records omit the deck; infer it only when the departing card was public.
  let deck: "deck" | "runeDeck" | "appropriateDeck" = recycled.deck ?? "appropriateDeck";
  if (!recycled.deck && card)
    deck = getGameplayCard(card.cardId).kind === "rune" ? "runeDeck" : "deck";
  const correction = { owner: recycled.player, deck };
  return {
    ...recordTournamentRuling(event, match, player, report.id, "communicationViolation", "warning"),
    correction,
  };
}
