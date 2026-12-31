import { describe, expect, it } from "vite-plus/test";
import { asCardInstanceId, P1 } from "@tcg/cyberpunk-engine";
import type { MoveLogEntry } from "../../engine";
import { soldCardReceipts } from "./soldCards";

function handSale(id: number, turnNumber: number, cardId: string, cardName: string): MoveLogEntry {
  return {
    id,
    side: "player",
    log: {
      type: "sellCard",
      playerId: P1,
      turnNumber,
      timestamp: id,
      cardId: asCardInstanceId(cardId),
      cardName,
    },
  };
}

describe("V2 public sale receipts", () => {
  it("shows only the current turn's banked sales, so older sales hide again", () => {
    const logs = [handSale(1, 3, "older", "Mox Inciters"), handSale(2, 4, "a", "Corpo Security")];
    const banked = new Set(["older", "a"]);
    expect(soldCardReceipts(logs, banked, "player", 4)).toMatchObject([
      { cardId: "a", cardName: "Corpo Security", turnNumber: 4 },
    ]);
    expect(soldCardReceipts(logs, banked, "player", 3)).toMatchObject([
      { cardId: "older", cardName: "Mox Inciters", turnNumber: 3 },
    ]);
  });

  it("keeps deck sales hidden even when old logs contain card IDs and names", () => {
    const logs: MoveLogEntry[] = [
      {
        id: 1,
        side: "player",
        log: {
          type: "action",
          playerId: P1,
          turnNumber: 4,
          timestamp: 1,
          messageKey: "effect.sellFromDeck.resolved",
          params: {
            soldCardIdsList: ["a", "b"],
            soldCardNamesList: ["Corpo Security", "Field Operator"],
            soldCardIds: "a, b",
            soldCardNames: "Corpo Security, Field Operator",
          },
        },
      },
    ];
    expect(soldCardReceipts(logs, new Set(["a", "b"]), "player", 4)).toEqual([]);
  });

  it("drops a receipt once the card leaves the Eddies area (undo or removal)", () => {
    const logs = [handSale(1, 4, "a", "Corpo Security")];
    expect(soldCardReceipts(logs, new Set(["a"]), "player", 4).map(({ cardId }) => cardId)).toEqual(
      ["a"],
    );
    expect(soldCardReceipts(logs, new Set(), "player", 4)).toEqual([]);
  });

  it("ignores sales logged by the other side", () => {
    const logs: MoveLogEntry[] = [
      { id: 1, side: "opponent", log: handSale(1, 4, "a", "Corpo Security").log },
    ];
    expect(soldCardReceipts(logs, new Set(["a"]), "player", 4)).toEqual([]);
  });
});
