// New variants must not change hand-authored behavior, card slugs or the
// previously selected printing. Match by artId so old -pN and _pN ids agree.
export function appendPrintings<T extends { id: string; artId: string }>(
  source: string,
  metadata: { id: string; printings: readonly T[] },
): string {
  const block = source.match(/^  printings: \[([\s\S]*?)^  \],/m);
  if (!block) throw new Error("No printing list on " + metadata.id);
  const existing = new Set(
    [...block[1]!.matchAll(/(?:^|[{,\s])"?artId"?:\s*"([^"]+)"/gm)].map((match) => match[1]!),
  );
  const pending = metadata.printings.filter((print) => !existing.has(print.artId));
  if (!pending.length) return source;
  const ids = [...block[1]!.matchAll(/(?:^|[{,\s])"?id"?:\s*"([^"]+)"/gm)].map(
    (match) => match[1]!,
  );
  if (ids.length !== existing.size) throw new Error("Review existing art ids on " + metadata.id);
  const nextIds = new Set(ids);
  for (const print of pending) {
    if (nextIds.has(print.id) || existing.has(print.artId))
      throw new Error("Ambiguous printing on " + metadata.id);
    nextIds.add(print.id);
    existing.add(print.artId);
  }
  const additions = pending.map((print) => JSON.stringify(print) + ",").join("\n");
  const next = source.replace(block[0], () => "  printings: [" + block[1] + additions + "\n  ],");
  const siblings =
    "  reprints: " + JSON.stringify([...ids, ...pending.map((print) => print.id)]) + ",";
  if (/^  reprints:/m.test(next)) return next.replace(/^  reprints: \[[^\]]*\],/m, () => siblings);
  return next.replace(/^  selectedPrintingId:/m, () => siblings + "\n  selectedPrintingId:");
}
