import type { MoveLogEntry, Side } from "../../engine";
import { soldCardImageUrl } from "../GameBoard/useLastSoldCard";

export interface SoldCardReceipt {
  cardId: string;
  cardName: string;
  imageUrl?: string;
  turnNumber: number;
}

/**
 * Only a normal Sell reveals the card from hand. Do not recover hidden deck
 * sales from old action logs, even if they contain card IDs (CR 11.12.2.1).
 */
export function soldCardReceipts(
  moveLogs: ReadonlyArray<MoveLogEntry>,
  eddieCardIds: ReadonlySet<string>,
  side: Side,
  currentTurnNumber: number,
): SoldCardReceipt[] {
  const receipts = new Map<string, SoldCardReceipt>();
  for (const { side: logSide, log } of moveLogs) {
    if (log.type !== "sellCard" || logSide !== side || log.turnNumber !== currentTurnNumber)
      continue;
    const cardId = String(log.cardId);
    if (!eddieCardIds.has(cardId) || !log.cardName) continue;
    receipts.set(cardId, {
      cardId,
      cardName: log.cardName,
      imageUrl: soldCardImageUrl(log.cardName),
      turnNumber: log.turnNumber,
    });
  }
  return [...receipts.values()];
}
