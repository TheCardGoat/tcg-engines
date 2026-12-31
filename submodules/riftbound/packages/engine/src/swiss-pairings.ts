/// <reference path="./vendor-types/edmonds-blossom-fixed.d.ts" />
import matching from "edmonds-blossom-fixed";
import type { SwissRecord } from "./swiss-tiebreakers.ts";

export type SwissPairingRecord = Pick<
  SwissRecord,
  "player" | "matchWins" | "matchDraws" | "matchesPlayed" | "opponents"
>;

/** Rule 202.2.a. Maximize the number of tables, then the number with equal records. */
export function swissDraw(active: readonly string[], records: readonly SwissPairingRecord[]) {
  const byPlayer = new Map(records.map((row) => [row.player, row]));
  if (byPlayer.size !== records.length) throw Error("Duplicate Swiss record");
  const rows = active.map((id) => {
    const row = byPlayer.get(id);
    if (!row) throw Error("Missing Swiss record for an active entrant");
    const { matchWins, matchDraws, matchesPlayed, opponents } = row;
    if (
      ![matchWins, matchDraws, matchesPlayed].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      matchWins + matchDraws > matchesPlayed ||
      opponents.length > matchesPlayed ||
      opponents.includes(id)
    )
      throw Error("Invalid Swiss match record");
    return { ...row, faced: new Set(opponents) };
  });
  const edges: [number, number, number][] = [];
  for (const [i, a] of rows.entries()) {
    for (let j = i + 1; j < rows.length; j++) {
      const b = rows[j];
      if (a.faced.has(b.player) || b.faced.has(a.player)) continue;
      const same =
        a.matchWins === b.matchWins &&
        a.matchDraws === b.matchDraws &&
        a.matchesPlayed === b.matchesPlayed;
      edges.push([i, j, same ? 2 : 1]);
    }
  }
  const partners = matching(edges, true);
  const tables: [string, string][] = [];
  const byes: string[] = [];
  for (const [i, row] of rows.entries()) {
    const partner = partners[i] ?? -1;
    if (partner === -1) byes.push(row.player);
    else if (partner > i) tables.push([row.player, rows[partner].player]);
  }
  if (byes.length > 1) throw Error("No complete Swiss draw without repeat opponents");
  return { tables, byes };
}
