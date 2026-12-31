/** Shared palette for card faces and legend-owned UI. */
export const domainColors: Readonly<Record<string, string>> = {
  body: "#b75c22",
  mind: "#2878a5",
  calm: "#4c8734",
  fury: "#b13c39",
  order: "#aa892b",
  chaos: "#7f509c",
};
export function legendColors(domains: readonly string[]) {
  const colors = [...new Set(domains.map((domain) => domain.toLowerCase()))]
    .map((domain) => domainColors[domain])
    .filter((color): color is string => !!color);
  return { turn: colors[0] ?? "#b99c60", focus: colors[1] ?? colors[0] ?? "#8ca9ae" };
}
export function scoreProgress(score: number, target: number) {
  return target > 0 && Number.isFinite(score) && Number.isFinite(target)
    ? Math.max(0, Math.min(1, score / target))
    : 0;
}
