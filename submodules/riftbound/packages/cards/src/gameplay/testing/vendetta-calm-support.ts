import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const musicians = "ven-026-166",
  hammer = "ven-027-166",
  shen = "ven-042-166",
  unit = "ogn-219-298",
  calm = "ogn-042-298";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [...Array.from({ length: 8 }, () => ({ cardId: calm })), ...(p1.board ?? [])],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function equip(game: RiftboundTestEngine, target: string) {
  game.power("p1", calm);
  game.playerOne.activate(game.id("p1", hammer, "board"), 0, { targets: [[target]] });
  settle(game);
}
