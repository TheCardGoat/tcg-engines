import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const kingpin = "unl-001-219",
  clash = "unl-110-219",
  angler = "unl-132-219",
  dignitary = "unl-152-219",
  dredger = "unl-153-219",
  ripper = "unl-185-219",
  bird = "unl-t02",
  gold = "unl-t05",
  chaos = "ogn-166-298",
  body = "ogn-126-298",
  order = "ogn-214-298",
  small = "ogn-044-298",
  big = "ogn-219-298",
  kill = "ogn-229-298",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Array.from({ length: 6 }, () => ({ cardId: body })),
          ...Array.from({ length: 4 }, () => ({ cardId: order })),
          { cardId: chaos },
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  game.energy("p1", 10);
  game.power("p1", body, 2);
  game.power("p1", order, 2);
  game.power("p1", chaos);
  return game;
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function destroy(game: RiftboundTestEngine, card: string) {
  game.playerOne.play(game.id("p1", kill, "hand"), { targets: [[card]] });
  settle(game);
}
