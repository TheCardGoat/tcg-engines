import { getGameplayCard, limitedBlankBattlefieldId } from "@tcg/riftbound-cards/gameplay";
import { createLimitedSeries } from "./limited-series.ts";
import { registerLimitedDeck } from "./limited-deck.ts";
import type { LimitedDeck, LimitedRegistration } from "./limited-deck.ts";
import type { PlayerId } from "./types.ts";

type Packs = readonly (readonly string[])[];
interface SealedSeat {
  packs: Packs;
  opened: number;
  observed: boolean;
  sheet?: readonly string[];
  verified: boolean;
  registration?: LimitedRegistration;
}
export interface SealedTable {
  phase: "opening" | "recording" | "verifying" | "building";
  requiresRegistration: boolean;
  recordingPass?: "initial" | "correction";
  seats: Record<PlayerId, SealedSeat>;
  judgeCall?: { owner: PlayerId; pack: number };
}
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");

function checkPack(pack: readonly string[]) {
  for (const id of pack) {
    if (id === limitedBlankBattlefieldId) throw new Error("A blank is not a printed pack card");
    getGameplayCard(id);
  }
}

/** Two players seated opposite one another under Tournament Rules 602.4.a.8. */
export function createSealedTable(
  first: Packs,
  second: Packs,
  level: "casual" | "competitive" | "professional",
  judgeRequiresRegistration = false,
): SealedTable {
  function seat(packs: Packs): SealedSeat {
    if (packs.length !== 6) throw new Error("Sealed requires six boosters per player");
    packs.forEach(checkPack);
    return { packs: structuredClone(packs), opened: 0, observed: false, verified: false };
  }
  return {
    phase: "opening",
    requiresRegistration: level !== "casual" || judgeRequiresRegistration,
    seats: { p1: seat(first), p2: seat(second) },
  };
}
function updateSeat(
  state: SealedTable,
  player: PlayerId,
  changes: Partial<SealedSeat>,
): SealedTable {
  return { ...state, seats: { ...state.seats, [player]: { ...state.seats[player], ...changes } } };
}
export function openSealedBooster(state: SealedTable, owner: PlayerId): SealedTable {
  const seat = state.seats[owner];
  if (
    state.phase !== "opening" ||
    state.judgeCall ||
    seat.opened === 6 ||
    (state.requiresRegistration && owner === "p2" && !state.seats.p1.observed)
  )
    throw new Error("This seat cannot open another booster now");
  const next = updateSeat(state, owner, { opened: seat.opened + 1 });
  if (!state.requiresRegistration && next.seats.p1.opened === 6 && next.seats.p2.opened === 6)
    next.phase = "building";
  return next;
}
export function confirmSealedObservation(state: SealedTable, observer: PlayerId): SealedTable {
  const owner = other(observer),
    seat = state.seats[owner];
  if (
    state.phase !== "opening" ||
    !state.requiresRegistration ||
    state.judgeCall ||
    seat.opened !== 6 ||
    seat.observed
  )
    throw new Error("No opposing pool awaits observation");
  const next = updateSeat(state, owner, { observed: true });
  if (next.seats.p1.observed && next.seats.p2.observed) {
    next.phase = "recording";
    next.recordingPass = "initial";
  }
  return next;
}
/** 414.5 and 602.4.a.8: opened physical cards follow the pool during the exchange.
 * Unopened boosters remain at their original seat. A disputed pool needs a physical check. */
export function sealedOpeningPossessions(state: SealedTable, player: PlayerId) {
  const seats = ["p1", "p2"] as const;
  const uncertainRecording =
    state.phase === "recording" &&
    (state.recordingPass === "correction" ||
      (!state.recordingPass && seats.some((id) => state.seats[id].sheet !== undefined)));
  if (state.judgeCall || uncertainRecording)
    throw Error(
      "Verify physical possession with the scorekeeper during a pool inspection or correction",
    );
  const cards = seats.flatMap((owner) => {
    const seat = state.seats[owner];
    const exchanged = seat.observed && (state.phase === "opening" || state.phase === "recording");
    const holder = exchanged ? other(owner) : owner;
    return holder === player ? seat.packs.slice(0, seat.opened).flat() : [];
  });
  const seat = state.seats[player];
  return { cards, unopenedBoosters: seat.packs.length - seat.opened };
}
/** Physical condition and product-specific rarity are reported by the opener or observer. */
export function reportSealedPackError(
  state: SealedTable,
  owner: PlayerId,
  pack: number,
): SealedTable {
  const seat = state.seats[owner];
  if (
    state.judgeCall ||
    seat.observed ||
    !Number.isInteger(pack) ||
    pack < 0 ||
    pack >= seat.opened ||
    (state.phase !== "opening" &&
      !(state.phase === "building" && !state.requiresRegistration && !seat.registration))
  )
    throw new Error("No opened booster available for inspection");
  return { ...state, judgeCall: { owner, pack } };
}
/** The judge may retain atypical product or supply replacement contents. */
export function resolveSealedPackError(
  state: SealedTable,
  replacement?: readonly string[],
): SealedTable {
  if (!state.judgeCall) throw new Error("No pending booster inspection");
  const { owner, pack } = state.judgeCall;
  const { judgeCall, ...next } = state;
  if (!replacement) return next;
  checkPack(replacement);
  return updateSeat(next, owner, {
    packs: next.seats[owner].packs.map((p, i) => (i === pack ? [...replacement] : p)),
  });
}
export function recordOpposingSealedPool(
  state: SealedTable,
  recorder: PlayerId,
  cards: readonly string[],
): SealedTable {
  const owner = other(recorder);
  if (state.phase !== "recording" || state.seats[owner].sheet)
    throw new Error("No opposing pool awaits registration");
  checkPack(cards);
  const next = updateSeat(state, owner, { sheet: [...cards] });
  if (next.seats.p1.sheet && next.seats.p2.sheet) {
    next.phase = "verifying";
    delete next.recordingPass;
  }
  return next;
}
function playablePool(seat: SealedSeat) {
  return seat.packs.flat().filter((id) => !getGameplayCard(id).token);
}
export function verifyOwnSealedPool(state: SealedTable, owner: PlayerId): SealedTable {
  const seat = state.seats[owner];
  if (state.phase !== "verifying" || !seat.sheet || seat.verified)
    throw new Error("No returned sheet awaits verification");
  const expected = seat.packs.flat().sort(),
    recorded = [...seat.sheet].sort();
  if (expected.length !== recorded.length || expected.some((id, i) => id !== recorded[i]))
    return {
      ...updateSeat(state, owner, { sheet: undefined }),
      phase: "recording",
      recordingPass: "correction",
    };
  const next = updateSeat(state, owner, { verified: true });
  if (next.seats.p1.verified && next.seats.p2.verified) next.phase = "building";
  return next;
}
export function buildSealedDeck(
  state: SealedTable,
  owner: PlayerId,
  deck: LimitedDeck,
  bestOf: 1 | 3,
  bannedNames?: readonly string[],
): SealedTable {
  const seat = state.seats[owner];
  if (state.phase !== "building" || state.judgeCall || seat.registration)
    throw new Error("Cannot submit this Sealed configuration now");
  return updateSeat(state, owner, {
    registration: registerLimitedDeck(
      { format: "sealed", bestOf, cards: playablePool(seat), bannedNames },
      deck,
    ),
  });
}
export interface SealedTableView {
  phase: SealedTable["phase"];
  judgeCall?: SealedTable["judgeCall"];
  ownPacks: Packs;
  opposingPacks?: Packs;
  returnedSheet?: readonly string[];
  registration?: LimitedRegistration;
}

export function viewSealedTable(state: SealedTable, viewer: PlayerId): SealedTableView {
  const seat = state.seats[viewer],
    observed = state.seats[other(viewer)];
  return {
    phase: state.phase,
    judgeCall: state.judgeCall ? { ...state.judgeCall } : undefined,
    ownPacks: structuredClone(seat.packs.slice(0, seat.opened)),
    ...(state.requiresRegistration && (state.phase === "opening" || state.phase === "recording")
      ? { opposingPacks: structuredClone(observed.packs.slice(0, observed.opened)) }
      : {}),
    ...(seat.sheet && (state.phase === "verifying" || state.phase === "building")
      ? { returnedSheet: [...seat.sheet] }
      : {}),
    ...(seat.registration ? { registration: structuredClone(seat.registration) } : {}),
  };
}

/** Rule 602.3.f allows an unregistered starting deck to change between matches. */
export function changeCasualSealedDeck(
  state: SealedTable,
  owner: PlayerId,
  deck: LimitedDeck,
): SealedTable {
  const current = state.seats[owner].registration;
  if (state.requiresRegistration || !current || state.judgeCall)
    throw new Error("No freely configurable Sealed deck is available");
  return updateSeat(state, owner, { registration: registerLimitedDeck(current.pool, deck) });
}

interface SealedEntrant {
  table: number;
  seat: PlayerId;
}

/** Pair original deck-building seats, independently of the seats assigned for this match. */
export function startSealedSeries(
  tables: readonly SealedTable[],
  first: SealedEntrant,
  second: SealedEntrant,
) {
  if (first.table === second.table && first.seat === second.seat)
    throw new Error("Pair two different Sealed entrants");
  function registration(entrant: SealedEntrant) {
    const table = tables[entrant.table];
    const deck = table?.seats[entrant.seat].registration;
    if (!deck || table.judgeCall) throw new Error("Sealed registration is unavailable");
    return deck;
  }
  return createLimitedSeries(registration(first), registration(second));
}
