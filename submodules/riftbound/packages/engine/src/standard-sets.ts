import { gameplayCards } from "@tcg/riftbound-cards/gameplay";

/** Tournament 601.3.c, English-market product launch dates for the October 2026 Standard. */
const englishReleases = {
  ogn: "2025-10-31",
  ogs: "2025-10-31",
  sfd: "2026-02-13",
  unl: "2026-05-08",
  ven: "2026-07-31",
  rad: "2026-10-23",
} as const;
export type StandardSet = keyof typeof englishReleases;

// Riot's Korean launch announcements include Proving Grounds with Origins.
const koreanReleases: Partial<Record<StandardSet, string>> = {
  ogn: "2026-09-18",
  ogs: "2026-09-18",
  sfd: "2026-12-11",
};

function checkDate(date: string): void {
  const instant = new Date(date);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(instant.getTime()) ||
    instant.toISOString().slice(0, 10) !== date
  )
    throw new Error("Expected a local calendar date in YYYY-MM-DD format");
}

/** Supply the event region's complete calendar to override English dates. Omitted sets are unavailable. */
export function releasedStandardSets(
  localEventDate: string,
  calendar: Partial<Record<StandardSet, string>> | "korea" = englishReleases,
): StandardSet[] {
  checkDate(localEventDate);
  const releases = calendar === "korea" ? koreanReleases : calendar;
  return (Object.keys(englishReleases) as StandardSet[]).filter((set) => {
    const release = releases[set];
    if (release === undefined) return false;
    checkDate(release);
    return release <= localEventDate;
  });
}

// 601.2.a–c. Out-of-range reprints can be played through another legal printing of the full name.
const setsByName = new Map<string, Set<string>>();
for (const card of gameplayCards) {
  const id = /^([a-z]+)-(\d+)[a-z]*-(\d+)$/.exec(card.id);
  if (!id || Number(id[2]) > Number(id[3]) || card.token) continue;
  const sets = setsByName.get(card.name) ?? new Set<string>();
  sets.add(id[1]);
  setsByName.set(card.name, sets);
}

export function nameInStandardSets(name: string, sets: readonly StandardSet[]): boolean {
  const printings = setsByName.get(name);
  return !!printings && sets.some((set) => printings.has(set));
}
