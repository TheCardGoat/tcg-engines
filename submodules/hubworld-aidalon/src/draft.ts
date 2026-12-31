import { registrationCards } from "./registration";
import { shuffle } from "./table";

// Rulebook pp. 23 and 25. Seats increase clockwise. Seat zero picks first.
const rounds = [
  { size: 6, pass: -1 }, // agents, right
  { size: 9, pass: 1 }, // 5–6 pips, left
  { size: 12, pass: -1 }, // 3–4 pips, right
  { size: 15, pass: 1 }, // 1–2 pips, left
];

export interface DraftState {
  bank: string[];
  seekers: string[];
  seats: number[];
  rounds: string[][];
  round: number;
  packs: string[][];
  picked: boolean[];
  pools: string[][];
}

export function startDraft(count: number, stock: readonly string[], seed: number): DraftState {
  if (!Number.isSafeInteger(count) || count < 1 || stock.length < count * 44)
    throw new RangeError("Insufficient stock or invalid seat count");
  const random = { random: seed >>> 0 };
  const piles: string[][] = rounds.map(() => []);
  const seekers: string[] = [];
  for (const id of stock) {
    const row = registrationCards.get(id);
    if (!row) throw new Error("Unknown draft printing " + id);
    if (row.type === "seeker") seekers.push(id);
    else if (row.type === "agent") piles[0].push(id);
    else if (row.pips) piles[4 - Math.ceil(row.pips / 2)].push(id);
  }
  if (seekers.length < 2 * count || piles.some((pile, i) => pile.length < count * rounds[i].size))
    throw new Error("Insufficient draft pile");
  for (const pile of [seekers, ...piles]) shuffle(random, pile);
  const seats = Array.from({ length: count }, (_, i) => i);
  return {
    bank: seekers.splice(0, 3),
    seekers,
    seats: seats.concat(seats.toReversed()),
    rounds: piles,
    round: -1,
    packs: [],
    picked: seats.map(() => false),
    pools: seats.map(() => []),
  };
}

function deal(state: DraftState) {
  state.round++;
  if (state.round === rounds.length) {
    state.packs = [];
    return;
  }
  const { size } = rounds[state.round];
  state.packs = state.pools.map(() => state.rounds[state.round].splice(0, size));
}

/** The state belongs to the organizer. Only this view is safe for a seat. */
export function draftView(state: DraftState, seat: number) {
  if (!Number.isInteger(seat) || !state.pools[seat]) throw new RangeError("Unknown draft seat");
  const complete = state.round === rounds.length;
  const choosing = state.round < 0;
  const canPick = !complete && (choosing ? state.seats[0] === seat : !state.picked[seat]);
  return {
    complete,
    canPick,
    round: state.round,
    pool: [...state.pools[seat]],
    options: choosing ? [...state.bank] : canPick ? [...state.packs[seat]] : [],
  };
}

export function pickDraft(previous: DraftState, seat: number, id: string): DraftState {
  const view = draftView(previous, seat);
  if (!view.canPick || !view.options.includes(id)) throw new RangeError("Unavailable draft pick");
  const state = structuredClone(previous);
  state.pools[seat].push(id);
  if (state.round < 0) {
    state.bank.splice(state.bank.indexOf(id), 1);
    const refill = state.seekers.shift();
    if (refill) state.bank.push(refill);
    state.seats.shift();
    if (!state.seats.length) deal(state);
  } else {
    const pack = state.packs[seat];
    pack.splice(pack.indexOf(id), 1);
    state.picked[seat] = true;
    if (state.picked.every(Boolean)) {
      state.picked.fill(false);
      if (!pack.length) deal(state);
      else {
        const { pass } = rounds[state.round];
        const count = state.pools.length;
        state.packs = state.packs.map((_, i) => state.packs[(i - pass + count) % count]);
      }
    }
  }
  return state;
}
