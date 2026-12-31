import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const reaper = "ven-009-166",
  dragon = "ven-016-166",
  renekton = "ven-019-166",
  reveler = "ven-020-166",
  unit = "ogn-088-298",
  fury = "ogn-007-298",
  calm = "ogn-042-298";
export function setup(cardId: string, count = 4, extra: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...extra,
        board: [
          { cardId },
          ...Array.from({ length: count }, () => ({ cardId: fury })),
          ...(extra.board ?? []),
        ],
      },
      p2: {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function attack(game: RiftboundTestEngine, cardId: string) {
  game.playerOne.move([game.id("p1", cardId, "board")], "battlefield:0");
}
