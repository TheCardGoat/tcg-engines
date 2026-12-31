import { shuffle } from "./random.ts";

/** Scorekeeper totals. Draws count as played, and only victories count as wins. */
export interface SwissRecord {
  player: string;
  matchWins: number;
  matchDraws: number;
  matchesPlayed: number;
  gameWins: number;
  gamesPlayed: number;
  /** One entry for each encounter with an actual opponent. */
  opponents: readonly string[];
}

type Fraction = readonly [bigint, bigint];

function rate(wins: number, played: number): Fraction {
  if (!Number.isSafeInteger(wins) || !Number.isSafeInteger(played) || wins < 0 || wins > played)
    throw new Error("Invalid win record");
  return [BigInt(wins), BigInt(played || 1)];
}

function gcd(a: bigint, b: bigint): bigint {
  while (b) [a, b] = [b, a % b];
  return a;
}

function average(rates: readonly Fraction[]): Fraction {
  let sum = 0n,
    denominator = 1n;
  for (const [wins, played] of rates) {
    const common = gcd(denominator, played);
    sum = sum * (played / common) + wins * (denominator / common);
    denominator *= played / common;
  }
  return [sum, denominator * BigInt(rates.length || 1)];
}

function compareDescending([a, b]: Fraction, [c, d]: Fraction) {
  const difference = a * d - c * b;
  return difference > 0n ? -1 : difference < 0n ? 1 : 0;
}

/** Tournament 409. Order a group that is tied on match record, using the scorekeeper's draw seed for replay. */
export function breakSwissStandingsTie(
  records: readonly SwissRecord[],
  tied: readonly string[],
  seed: number,
): string[] {
  if (!Number.isSafeInteger(seed) || new Set(tied).size !== tied.length)
    throw new Error("Invalid tie-break draw");
  const byPlayer = new Map(records.map((row) => [row.player, row]));
  if (byPlayer.size !== records.length) throw new Error("Duplicate Swiss record");
  function lookup(player: string) {
    const record = byPlayer.get(player);
    if (!record) throw new Error("Missing Swiss record");
    return record;
  }
  const first = tied.length ? lookup(tied[0]) : undefined;
  const ranked = tied.map((player) => {
    const row = lookup(player);
    rate(row.matchWins, row.matchesPlayed);
    rate(row.matchDraws, row.matchesPlayed - row.matchWins);
    if (
      first &&
      (row.matchWins !== first.matchWins ||
        row.matchDraws !== first.matchDraws ||
        row.matchesPlayed !== first.matchesPlayed)
    )
      throw new Error("Rule 409 requires equal match records");
    if (row.opponents.includes(player) || row.opponents.length > row.matchesPlayed)
      throw new Error("Invalid opponent history");
    const opponents = row.opponents.map(lookup);
    return {
      player,
      opponentMatch: average(opponents.map((o) => rate(o.matchWins, o.matchesPlayed))),
      ownGame: rate(row.gameWins, row.gamesPlayed),
      opponentGame: average(opponents.map((o) => rate(o.gameWins, o.gamesPlayed))),
    };
  });
  const compare = (a: (typeof ranked)[number], b: (typeof ranked)[number]) =>
    compareDescending(a.opponentMatch, b.opponentMatch) ||
    compareDescending(a.ownGame, b.ownGame) ||
    compareDescending(a.opponentGame, b.opponentGame);
  ranked.sort(compare);
  const ordered: string[] = [];
  const rng = { rng: seed >>> 0 || 0x9e3779b9 };
  for (let start = 0; start < ranked.length; ) {
    let end = start + 1;
    while (end < ranked.length && compare(ranked[start], ranked[end]) === 0) end++;
    const group = ranked.slice(start, end).map((r) => r.player);
    for (const player of shuffle(rng, group.sort())) ordered.push(player);
    start = end;
  }
  return ordered;
}
