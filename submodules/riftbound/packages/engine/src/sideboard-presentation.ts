import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { mismatchedDeckElements } from "./deck-check.ts";
import type { MatchState } from "./match.ts";
import { shuffle } from "./random.ts";
import { relocate } from "./runtime.ts";
import { createInstance } from "./setup.ts";
import type { StandardEvent } from "./standard-event.ts";
import { recordTournamentRuling, type TournamentRulingResult } from "./tournament-error.ts";
import type { DeckList, GameState, PlayerId } from "./types.ts";

export interface SideboardPresentationReport {
  id: string;
  discoveredBy: "owner" | "opponent" | "official";
  /** The judge can establish that the physical position cannot be simply restored. */
  simpleExchangePossible: boolean;
  /** Physical copies identified by the judge when identical names span multiple zones. */
  identifiedCards?: readonly string[];
  knownTop: number;
  knownBottom: number;
  /** Independent physical observation before the engine has dealt the opening hands. */
  presentedBeforeDraw?: DeckList;
}

const name = (id: string) => getGameplayCard(id).name;

/** Return the physical slots exceeding the registered count of their name. */
function extraSlots(actual: readonly string[], expected: readonly string[]): number[] {
  const remaining = new Map<string, number>();
  for (const id of expected) remaining.set(name(id), (remaining.get(name(id)) ?? 0) + 1);
  return actual.flatMap((id, index) => {
    const n = name(id),
      count = remaining.get(n) ?? 0;
    if (!count) return [index];
    remaining.set(n, count - 1);
    return [];
  });
}

function cardsToExchange(
  game: GameState,
  player: PlayerId,
  outgoing: readonly string[],
  registered: DeckList,
  report: SideboardPresentationReport,
) {
  const p = game.players[player];
  const end = p.deck.length - report.knownBottom;
  const available = [
    ...p.deck.slice(report.knownTop, end),
    ...p.deck.slice(0, report.knownTop),
    ...p.deck.slice(end),
    ...p.hand,
  ];
  if (report.identifiedCards) {
    const identified = report.identifiedCards;
    if (
      identified.length !== outgoing.length ||
      new Set(identified).size !== identified.length ||
      identified.some((id) => !available.includes(id) || game.cards[id].owner !== player) ||
      extraSlots(
        identified.map((id) => game.cards[id].cardId),
        outgoing,
      ).length
    )
      throw Error("Identify the excess physical cards in the main deck or hand");
    available.splice(0, available.length, ...identified);
  }
  const chosen: string[] = [];
  for (const id of outgoing) {
    const cardName = name(id);
    const index = available.findIndex(
      (instance) =>
        name(game.cards[instance].cardId) === cardName && game.cards[instance].owner === player,
    );
    if (index < 0) return;
    const [instance] = available.splice(index, 1);
    // 703.4.c.4.a: once a same-name copy has been played and another drawn,
    // substituting the hand copy cannot establish the intended one-to-one exchange.
    if (
      p.hand.includes(instance) &&
      registered.main.some((card) => name(card) === cardName) &&
      Object.values(game.cards).some(
        (c) =>
          c.owner === player &&
          !["deck", "hand", "champion", "legend", "runeDeck", "removed"].includes(c.zone) &&
          name(c.cardId) === cardName,
      )
    )
      return;
    chosen.push(instance);
  }
  return chosen;
}

/** Trusted 703.4.c.2.a ruling for a main-deck/sideboard exchange left over in game one. */
export function restoreGameOneSideboard(
  event: StandardEvent,
  match: MatchState,
  player: PlayerId,
  report: SideboardPresentationReport,
): TournamentRulingResult {
  if (
    match.results.length ||
    match.phase === "finished" ||
    (match.bestOf === 1 && match.bestOfOneSideboarding !== false)
  )
    throw Error("Choose a first game requiring the registered starting deck");
  if (
    !["owner", "opponent", "official"].includes(report.discoveredBy) ||
    typeof report.simpleExchangePossible !== "boolean"
  )
    throw Error("Identify the finder and the judge's restoration assessment");
  const active = match.phase === "playing" ? match.game : undefined;
  if (match.phase === "playing" && !active) throw Error("Missing active game");
  if (!active && report.identifiedCards)
    throw Error("Identify card instances after the opening draw");
  if (active && report.presentedBeforeDraw) throw Error("Use the active game's presented deck");
  const expected = match.registered[player],
    presented = report.presentedBeforeDraw ?? match.decks[player];
  const mismatches = mismatchedDeckElements(expected, presented);
  if (
    !mismatches.includes("main") ||
    !mismatches.includes("sideboard") ||
    mismatches.some((s) => s !== "main" && s !== "sideboard") ||
    expected.main.length !== presented.main.length
  )
    throw Error("Identify an incorrect main deck and sideboard exchange");
  const side = presented.sideboard ?? [],
    registeredSide = expected.sideboard ?? [];
  if (
    side.length !== registeredSide.length ||
    extraSlots([...presented.main, ...side], [...expected.main, ...registeredSide]).length
  )
    throw Error("Account for the registered cards in the presented deck and sideboard");

  const mainSlots = extraSlots(presented.main, expected.main);
  const sideSlots = extraSlots(side, registeredSide);
  const outgoing = mainSlots.map((i) => presented.main[i]);
  const afterDrawLoss = active && report.discoveredBy !== "owner";
  const rule = (initial: "warning" | "gameLoss") =>
    recordTournamentRuling(event, match, player, report.id, "deckPresentation", initial);
  if (afterDrawLoss || !report.simpleExchangePossible) return rule("gameLoss");
  let instances: string[] | undefined;
  if (active) {
    const p = active.players[player];
    if (
      !Number.isSafeInteger(report.knownTop) ||
      !Number.isSafeInteger(report.knownBottom) ||
      report.knownTop < 0 ||
      report.knownBottom < 0 ||
      report.knownTop + report.knownBottom > p.deck.length
    )
      throw Error("Identify the randomized portion of the deck");
    if (match.championSearch || active.prompt || active.suspendedAction || active.resolution)
      throw Error("Finish the pending choice before exchanging cards");
    if (!p.sideboard || p.sideboard.length !== side.length || extraSlots(p.sideboard, side).length)
      throw Error("Reconcile the active sideboard before applying the exchange");
    instances = cardsToExchange(active, player, outgoing, expected, report);
    if (!instances) return rule("gameLoss");
  }
  const ruling = rule("warning");
  if (ruling.incident.penalty === "gameLoss") return ruling;
  const next = structuredClone(match);
  const main = [...presented.main],
    fixedSide = [...side];
  for (const [n, slot] of mainSlots.entries()) {
    main[slot] = side[sideSlots[n]];
    fixedSide[sideSlots[n]] = outgoing[n];
  }
  next.decks[player] = { ...structuredClone(presented), main, sideboard: fixedSide };
  if (next.game && instances) {
    const game = next.game,
      p = game.players[player],
      actualSide = p.sideboard!;
    const restoredMain = [...presented.main];
    const usedSlots = new Set<number>();
    const incomingSlots = shuffle(game, extraSlots(actualSide, registeredSide));
    for (const [n, id] of instances.entries()) {
      const old = game.cards[id],
        zone = old.zone;
      if (zone !== "deck" && zone !== "hand") throw Error("Expected a deck or hand exchange");
      const position = p[zone].indexOf(id),
        slot = incomingSlots[n];
      // Preserve the actual printing returned to the sideboard in the match snapshot.
      const mainIndex = presented.main.findIndex(
        (card, i) => card === old.cardId && !usedSlots.has(i),
      );
      if (mainIndex < 0) throw Error("Reconcile the presented printing with the active deck");
      usedSlots.add(mainIndex);
      const fresh = createInstance(game, actualSide[slot], player, zone);
      restoredMain[mainIndex] = fresh.cardId;
      actualSide[slot] = old.cardId;
      relocate(game, old, "removed");
      p[zone].splice(position, 0, fresh.id);
    }
    next.decks[player] = { ...next.decks[player], main: restoredMain, sideboard: [...actualSide] };
    const count = p.deck.length - report.knownTop - report.knownBottom;
    p.deck.splice(
      report.knownTop,
      count,
      ...shuffle(game, p.deck.slice(report.knownTop, report.knownTop + count)),
    );
    delete next.decision;
  }
  return { ...ruling, match: next };
}
