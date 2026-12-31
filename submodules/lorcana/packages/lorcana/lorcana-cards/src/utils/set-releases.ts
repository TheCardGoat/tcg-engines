import sets from "../data/sets.json";

/**
 * First local game-store availability of an English expansion. This can
 * precede mass retail and does not date a later event promo or its legality.
 * Set IDs stay stable when a placeholder product code is replaced.
 */
const dates = new Map<string, string>([
  // https://lorcana.wiki/index.php?title=List_of_Disney_Lorcana_sets
  ["set1", "2023-08-18"],
  ["set2", "2023-11-17"],
  ["set3", "2024-02-23"],
  ["set4", "2024-05-17"],
  ["set5", "2024-08-09"],
  ["set6", "2024-11-15"],
  // https://lorcana.gg/archazias-island-products/
  ["set7", "2025-03-07"],
  // https://disneylorcana.com/en/news/2025/05/2025-5_reign-of-jafar-enchanteds/
  ["set8", "2025-05-30"],
  // https://disneylorcana.com/en/news/2025/08/2025-8-fabled-prerelease-primer/
  ["set9", "2025-08-29"],
  // https://disneylorcana.com/en/news/2025/10/2025-10_whispers-in-the-well-press-release/
  ["set10", "2025-11-07"],
  // https://disneylorcana.com/en/news/2026/01/2026-01-winterspell-press-release/
  ["set11", "2026-02-13"],
  ["set12", "2026-05-08"],
  // https://www.disneylorcana.com/en-GB/news/2026/07/attack-of-the-vine-prerelease
  ["set13", "2026-07-17"],
  // https://disneylorcana.com/en/news/2026/09/disney-lorcana-trading-card-game-heads-to-hyperia-city/
  ["set14", "2026-10-16"],
]);

export function getLorcanaSetReleaseDate(setId: string): string | undefined {
  return dates.get(setId);
}

/** Resolve set14, 14 and 014 as well as a printed set code such as WSP. */
export function resolveLorcanaSetId(input: string): string | undefined {
  const key = input.toLowerCase();
  const id = /^\d+$/.test(key) ? "set" + Number(key) : key;
  return Object.values(sets).find((set) => set.id === id || set.code.toLowerCase() === key)?.id;
}

export const LORCANA_SET_RELEASES = Object.values(sets).flatMap(({ id, code, name }) => {
  const releaseDate = getLorcanaSetReleaseDate(id);
  return releaseDate ? [{ code, name, releaseDate }] : [];
});
