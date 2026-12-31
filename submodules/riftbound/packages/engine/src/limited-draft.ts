import { getGameplayCard, limitedBlankBattlefieldId } from "@tcg/riftbound-cards/gameplay";
import { registerLimitedDeck } from "./limited-deck.ts";
import type { LimitedDeck, LimitedRegistration } from "./limited-deck.ts";
import { createLimitedSeries } from "./limited-series.ts";
import { createLimitedGame } from "./setup.ts";
import type { PlayerId } from "./types.ts";
import { shuffle } from "./random.ts";

/** Pack contents after the separate rune/token has been removed and the product checked. */
export interface DraftEntrant {
  player: string;
  packs: readonly (readonly string[])[];
  /** Removed rune or token kept by the opener, if recorded, in pack order. */
  keptInserts?: readonly (string | null)[];
}
interface DraftSeat {
  player: string;
  packs: string[][];
  keptInserts?: (string | null)[];
  pile: string[];
  held?: string[];
  openingPack?: boolean;
  packError?: "quantity" | "condition" | "rarity";
  queue: string[][];
  registration?: LimitedRegistration;
}
type DraftPermission = "discussion" | "reveal" | "outsideAdvice" | "electronicNotes";
type DraftCommunication =
  | { kind: "discussion" | "outsideAdvice" | "electronicNotes"; text: string }
  | { kind: "reveal"; from: "pack" | "pile"; slot: number };
type DraftRecord =
  | { player: string; kind: Exclude<DraftPermission, "reveal">; text: string }
  | { player: string; kind: "reveal"; cardId: string };
export interface LimitedDraft {
  level: "casual" | "competitive" | "professional";
  phase: "betweenPacks" | "drafting" | "finished";
  packNumber: number;
  /** Official elapsed time for each opened pack round, in milliseconds. */
  roundTimesMs?: (number | null)[];
  judgeReview: boolean;
  permissions?: readonly DraftPermission[];
  communications?: readonly DraftRecord[];
  judgeRequiresRegistration?: boolean;
  /** The next index is the player to the left. */
  seats: DraftSeat[];
}

function checkDraftPrintings(cards: readonly string[]) {
  for (const id of cards)
    if (id === limitedBlankBattlefieldId || getGameplayCard(id).token)
      throw new Error("Expected a draftable printing");
}
function checkKeptInsert(id: string | null) {
  if (id === null) return;
  const card = getGameplayCard(id);
  if (card.kind !== "rune" && !card.token) throw new Error("Expected a removed rune or token");
}

export function createLimitedDraft(
  entrants: readonly DraftEntrant[],
  seed: number,
  level: LimitedDraft["level"],
  judgeRequiresRegistration = false,
): LimitedDraft {
  if (!Number.isInteger(seed)) throw new Error("Seed must be an integer");
  if (entrants.length < 2 || new Set(entrants.map((e) => e.player)).size !== entrants.length)
    throw new Error("A draft pod requires distinct players");
  const seats = entrants.map(({ player, packs, keptInserts }) => {
    if (packs.length !== 3 || packs.some((pack) => pack.length !== 13))
      throw new Error(
        "A verified draft pool requires three packs of thirteen draftable cards per player",
      );
    packs.forEach(checkDraftPrintings);
    if (keptInserts) {
      if (keptInserts.length !== packs.length)
        throw new Error("Identify the kept insert for each pack");
      keptInserts.forEach(checkKeptInsert);
    }
    return {
      player,
      packs: packs.map((pack) => [...pack]),
      pile: [],
      queue: [],
      ...(keptInserts && { keptInserts: [...keptInserts] }),
    };
  });
  return {
    level,
    judgeRequiresRegistration,
    ...(level === "professional" && { roundTimesMs: [] }),
    phase: "betweenPacks",
    packNumber: 0,
    judgeReview: false,
    seats: shuffle({ rng: seed >>> 0 || 0x9e3779b9 }, seats),
  };
}
/** 602.4.b.2.i leaves Competitive timing to the head judge. */
export function setCompetitiveDraftTiming(state: LimitedDraft, timed: boolean): LimitedDraft {
  if (state.level !== "competitive" || state.packNumber !== 0)
    throw new Error("Choose timing before opening the Competitive draft");
  return { ...state, roundTimesMs: timed ? [] : undefined };
}

function draftRoundTimes(state: LimitedDraft) {
  return (
    state.roundTimesMs ??
    (state.level === "professional" ? Array<number | null>(state.packNumber).fill(null) : undefined)
  );
}

/** Absolute reading from the tournament clock for the identified pack round. */
export function recordDraftRoundTime(
  state: LimitedDraft,
  packNumber: number,
  elapsedMs: number,
): LimitedDraft {
  if (state.phase !== "drafting" || state.packNumber !== packNumber)
    throw new Error("Identify the current open pack round");
  const previous = draftRoundTimes(state);
  if (!previous) throw new Error("No timing record for this draft round");
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs < (previous[packNumber - 1] ?? 0))
    throw new Error("Elapsed time must be a nondecreasing whole number of milliseconds");
  if (elapsedMs === previous[packNumber - 1]) return state;
  return { ...state, roundTimesMs: [...previous.slice(0, -1), elapsedMs] };
}

export function openDraftPackRound(state: LimitedDraft): LimitedDraft {
  if (state.phase !== "betweenPacks") throw new Error("Finish the current pack round first");
  const times = draftRoundTimes(state);
  return {
    ...state,
    phase: "drafting",
    ...(times && { roundTimesMs: [...times, 0] }),
    packNumber: state.packNumber + 1,
    judgeReview: false,
    seats: state.seats.map((s) => ({
      ...s,
      held: s.packs[0],
      openingPack: true,
      packs: s.packs.slice(1),
    })),
  };
}
function seatIndex(state: LimitedDraft, player: string): number {
  const index = state.seats.findIndex((s) => s.player === player);
  if (index < 0) throw new Error("Unknown drafter");
  return index;
}
/** 602.2 and 602.4.b.2.a. The opener can correct the expected inventory to what they found. */
export function reportDraftPackError(
  state: LimitedDraft,
  player: string,
  reason: "quantity" | "condition" | "rarity",
  observedCards?: readonly string[],
): LimitedDraft {
  const index = seatIndex(state, player);
  const seat = state.seats[index];
  if (
    state.phase !== "drafting" ||
    !seat.held ||
    !(seat.openingPack ?? seat.held.length === 13) ||
    seat.packError
  )
    throw new Error("Report a newly opened booster before its first pick");
  const cards = observedCards ?? seat.held;
  checkDraftPrintings(cards);
  if (reason === "quantity" && cards.length === 13)
    throw new Error("Record the incorrect booster count");
  return {
    ...state,
    seats: state.seats.map((s, i) =>
      i === index ? { ...s, held: [...cards], packError: reason } : s,
    ),
  };
}

/** Trusted head judge decision. Without a replacement the inspected contents stay in the pod. */
export function resolveDraftPackError(
  state: LimitedDraft,
  player: string,
  replacement?: { cards: readonly string[]; keptInsert: string | null },
): LimitedDraft {
  const index = seatIndex(state, player);
  const seat = state.seats[index];
  if (!seat.packError || !seat.held) throw new Error("No draft booster awaiting inspection");
  let held = seat.held,
    keptInserts = seat.keptInserts;
  if (replacement) {
    if (replacement.cards.length !== 13)
      throw new Error("Supply thirteen verified draftable cards");
    checkDraftPrintings(replacement.cards);
    checkKeptInsert(replacement.keptInsert);
    held = [...replacement.cards];
    keptInserts = [...(seat.keptInserts ?? [null, null, null])];
    keptInserts[state.packNumber - 1] = replacement.keptInsert;
  }
  const seats = state.seats.map((s, i) =>
    i === index
      ? { ...s, held: held.length ? held : undefined, keptInserts, packError: undefined }
      : s,
  );
  return afterDraftPackAction(state, seats);
}

function afterDraftPackAction(state: LimitedDraft, seats: DraftSeat[]): LimitedDraft {
  if (seats.some((s) => s.held || s.queue.length)) return { ...state, seats };
  return { ...state, seats, phase: state.packNumber === 3 ? "finished" : "betweenPacks" };
}

/** Scorekeeper's withdrawal inventory under 414.5. Queued packs wait in pass order;
 * the physical table establishes how many have actually reached the departing seat. */
export function draftWithdrawalPossessions(
  state: LimitedDraft,
  player: string,
  receivedQueuedPackCount?: number,
) {
  const seat = state.seats[seatIndex(state, player)];
  if (seat.packError)
    throw new Error("Resolve the booster inspection before recording possessions");
  if (seat.queue.length && receivedQueuedPackCount === undefined)
    throw new Error("Confirm how many waiting packs are physically at the withdrawing seat");
  const received = receivedQueuedPackCount ?? 0;
  if (!Number.isSafeInteger(received) || received < 0 || received > seat.queue.length)
    throw new Error("Choose a valid number of received packs");
  const inserts = seat.keptInserts?.slice(0, state.packNumber).filter((id) => id !== null) ?? [];
  return {
    cards: [
      ...seat.pile,
      ...(seat.held ?? []),
      ...seat.queue.slice(0, received).flat(),
      ...inserts,
    ],
    unopenedBoosters: seat.packs.length,
  };
}

export function takePassedDraftPack(state: LimitedDraft, player: string): LimitedDraft {
  const index = seatIndex(state, player),
    seat = state.seats[index];
  if (state.phase !== "drafting" || seat.held || !seat.queue.length)
    throw new Error("No passed pack can be picked up");
  return {
    ...state,
    seats: state.seats.map((s, i) =>
      i === index ? { ...s, held: s.queue[0], openingPack: false, queue: s.queue.slice(1) } : s,
    ),
  };
}
export function pickDraftCard(state: LimitedDraft, player: string, slot: number): LimitedDraft {
  const index = seatIndex(state, player),
    seat = state.seats[index];
  if (
    state.phase !== "drafting" ||
    !seat.held ||
    seat.packError ||
    !Number.isInteger(slot) ||
    slot < 0 ||
    slot >= seat.held.length
  )
    throw new Error("Choose a card in the held pack");
  const picked = seat.held[slot];
  const remaining = seat.held.filter((_, i) => i !== slot);
  const direction = state.packNumber === 2 ? -1 : 1;
  const destination = (index + direction + state.seats.length) % state.seats.length;
  const seats = state.seats.map((s, i) => {
    if (i === index) return { ...s, held: undefined, pile: [picked, ...s.pile] };
    if (i === destination && remaining.length) return { ...s, queue: [...s.queue, remaining] };
    return s;
  });
  return afterDraftPackAction(state, seats);
}

/** Trusted judge decision under 602.4.b.2.h. */
export function allowDraftPileReview(state: LimitedDraft): LimitedDraft {
  if (state.phase !== "betweenPacks" || state.packNumber === 0)
    throw new Error("Review is only available between packs");
  return { ...state, judgeReview: true };
}
/** Trusted head-judge decision under 602.4.b.2.d–f, independent of pile review. */
export function setCasualDraftPermissions(
  state: LimitedDraft,
  permissions: readonly DraftPermission[],
): LimitedDraft {
  if (state.level !== "casual" || state.phase === "finished")
    throw new Error("Draft exceptions require an ongoing Casual draft");
  return { ...state, permissions: [...new Set(permissions)] };
}

export function recordDraftCommunication(
  state: LimitedDraft,
  player: string,
  action: DraftCommunication,
): LimitedDraft {
  const seat = state.seats[seatIndex(state, player)];
  if (
    state.phase === "finished" ||
    state.level !== "casual" ||
    !state.permissions?.includes(action.kind)
  )
    throw new Error("This activity is not permitted during the draft");
  let record: DraftRecord;
  if (action.kind === "reveal") {
    const cards = action.from === "pack" ? seat.held : seat.held ? undefined : seat.pile;
    if (!cards || !Number.isInteger(action.slot) || action.slot < 0 || action.slot >= cards.length)
      throw new Error("Choose a card available for inspection at your own seat");
    record = { player, kind: "reveal", cardId: cards[action.slot] };
  } else {
    if (!action.text.trim()) throw new Error("Provide the message or note");
    record = { player, kind: action.kind, text: action.text };
  }
  return { ...state, communications: [...(state.communications ?? []), record] };
}

interface DraftView {
  roundTimesMs?: (number | null)[];
  packError?: DraftSeat["packError"];
  communications?: DraftRecord[];
  phase: LimitedDraft["phase"];
  packNumber: number;
  seats: { player: string; picks: number }[];
  registration?: LimitedRegistration;
  pack?: string[];
  canTakePack?: boolean;
  pile?: string[];
}
export function projectLimitedDraft(state: LimitedDraft, viewer?: string): DraftView {
  const seat = viewer === undefined ? undefined : state.seats[seatIndex(state, viewer)];
  const times = draftRoundTimes(state);
  const mayReview =
    seat &&
    !seat.held &&
    (state.level === "casual" || state.judgeReview || state.phase === "finished");
  const communications = state.communications?.filter(
    (record) =>
      record.kind === "reveal" || record.kind === "discussion" || record.player === viewer,
  );
  return {
    phase: state.phase,
    ...(times && { roundTimesMs: [...times] }),
    packNumber: state.packNumber,
    ...(communications?.length && {
      communications: communications.map((record) => ({ ...record })),
    }),
    seats: state.seats.map((s) => ({ player: s.player, picks: s.pile.length })),
    ...(seat?.packError && { packError: seat.packError }),
    ...(seat?.registration ? { registration: structuredClone(seat.registration) } : {}),
    ...(seat?.held ? { pack: [...seat.held] } : {}),
    ...(seat && !seat.held && seat.queue.length ? { canTakePack: true } : {}),
    ...(mayReview ? { pile: [...seat.pile] } : {}),
  };
}
export function registerDraftedDeck(
  state: LimitedDraft,
  player: string,
  deck: LimitedDeck,
  bestOf: 1 | 3,
  bannedNames?: readonly string[],
): LimitedRegistration {
  if (state.phase !== "finished") throw new Error("Finish the draft before building a deck");
  const seat = state.seats[seatIndex(state, player)];
  return registerLimitedDeck({ format: "draft", bestOf, cards: seat.pile, bannedNames }, deck);
}

/** Record the starting deck for subsequent matches after the final pick. */
export function submitDraftStartingDeck(
  state: LimitedDraft,
  player: string,
  deck: LimitedDeck,
  bestOf: 1 | 3,
  bannedNames?: readonly string[],
): LimitedDraft {
  const index = seatIndex(state, player);
  const previous = state.seats[index].registration;
  if (previous && (state.level !== "casual" || state.judgeRequiresRegistration))
    throw new Error("The registered Draft starting configuration is locked");
  if (previous && bestOf !== previous.pool.bestOf)
    throw new Error("A new configuration must retain the match length");
  const registration = previous
    ? registerLimitedDeck(previous.pool, deck)
    : registerDraftedDeck(state, player, deck, bestOf, bannedNames);
  return {
    ...state,
    seats: state.seats.map((seat, i) => (i === index ? { ...seat, registration } : seat)),
  };
}

function podRegistrations(
  state: LimitedDraft,
  first: string,
  second: string,
  bestOf: 1 | 3,
): [LimitedRegistration, LimitedRegistration] {
  if (first === second) throw new Error("Two different drafters must play");
  const registration = (player: string) => {
    const current = state.seats[seatIndex(state, player)].registration;
    if (!current || current.pool.bestOf !== bestOf)
      throw new Error(`Both drafters need a best-of-${bestOf} starting deck`);
    return current;
  };
  return [registration(first), registration(second)];
}

export function startDraftPodGame(
  state: LimitedDraft,
  first: string,
  second: string,
  seed: number,
  firstPlayer?: PlayerId,
) {
  return createLimitedGame(podRegistrations(state, first, second, 1), seed, firstPlayer);
}

/** Each new pairing starts from the pod registrations, including after a seat change. */
export function startDraftPodSeries(state: LimitedDraft, first: string, second: string) {
  return createLimitedSeries(...podRegistrations(state, first, second, 3));
}
