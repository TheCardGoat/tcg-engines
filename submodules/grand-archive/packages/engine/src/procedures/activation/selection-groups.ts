export function permutations<T>(values: readonly T[], limit: number): readonly (readonly T[])[] {
  const out: T[][] = [];
  const remaining = [...values];
  const selected: T[] = [];
  const visit = (): void => {
    if (out.length >= limit) return;
    if (remaining.length === 0) {
      out.push([...selected]);
      return;
    }
    for (let index = 0; index < remaining.length && out.length < limit; index += 1) {
      const [value] = remaining.splice(index, 1);
      selected.push(value!);
      visit();
      selected.pop();
      remaining.splice(index, 0, value!);
    }
  };
  visit();
  return out;
}

/** Enumerate distinct sets in candidate order, without materializing a power set. */
export function* grandArchiveSelectionOptions<T>(
  values: readonly T[],
  minimum: number,
  maximum: number,
  repeated = false,
): Generator<readonly T[]> {
  const limit = repeated ? maximum : Math.min(maximum, values.length);
  const chosen: T[] = [];
  function* fill(start: number, remaining: number): Generator<readonly T[]> {
    if (remaining === 0) {
      yield [...chosen];
      return;
    }
    for (let i = start; i < values.length && (repeated || values.length - i >= remaining); i++) {
      chosen.push(values[i]!);
      yield* fill(repeated ? i : i + 1, remaining - 1);
      chosen.pop();
    }
  }
  for (let n = minimum; n <= limit; n++) yield* fill(0, n);
}
