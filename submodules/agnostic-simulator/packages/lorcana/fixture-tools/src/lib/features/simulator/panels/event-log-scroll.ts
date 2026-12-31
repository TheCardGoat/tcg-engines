export interface ScrollMetrics {
  scrollHeight: number;
  scrollTop: number;
  clientHeight: number;
}

export function isScrolledNearBottom(
  { scrollHeight, scrollTop, clientHeight }: ScrollMetrics,
  thresholdPx = 24,
): boolean {
  return scrollHeight - scrollTop - clientHeight <= thresholdPx;
}

// Rows can join the last group or replace an older row at the log limit.
export function shouldAutoScrollOnNewRows(
  rowIds: readonly string[],
  previousRowIds: readonly string[],
): boolean {
  const seen = new Set(previousRowIds);
  return rowIds.some((id) => !seen.has(id));
}
