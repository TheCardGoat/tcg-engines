/** Two-seat local practice settings. The caller owns the storage key and strategy registry. */
export interface PracticeDeckSettings {
  playerOneDeckText: string;
  playerTwoDeckText: string;
  playerOneFixtureId?: string;
  playerTwoFixtureId?: string;
  strategyId: string;
  seed: string;
  opponentMode?: "bot" | "self";
}

export function readPracticeDeckSettings(
  key: string,
  storage?: Pick<Storage, "getItem">,
): PracticeDeckSettings | null {
  try {
    const raw = (storage ?? globalThis.localStorage)?.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw);
    const text = (field: string): string =>
      typeof value?.[field] === "string" ? value[field].trim() : "";
    const playerOneDeckText = text("playerOneDeckText");
    const playerTwoDeckText = text("playerTwoDeckText");
    const strategyId = text("strategyId");
    const seed = text("seed");
    if (!playerOneDeckText || !playerTwoDeckText || !strategyId || !seed) return null;
    return {
      playerOneDeckText,
      playerTwoDeckText,
      strategyId,
      seed,
      playerOneFixtureId: text("playerOneFixtureId") || undefined,
      playerTwoFixtureId: text("playerTwoFixtureId") || undefined,
      opponentMode: value.opponentMode === "self" ? "self" : "bot",
    };
  } catch {
    return null;
  }
}
