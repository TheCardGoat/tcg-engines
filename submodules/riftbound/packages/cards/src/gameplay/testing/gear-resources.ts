import { RiftboundTestEngine, testRunes } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const legend = "sfd-189-221",
  snax = "sfd-046-221",
  sword = "sfd-095-221",
  unit = "ogn-219-298";
export const runes = testRunes;
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        legend,
        ...p1,
        board: [
          ...Object.values(runes).flatMap((cardId) =>
            Array.from({ length: 12 }, () => ({ cardId })),
          ),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-295-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function add(game: RiftboundTestEngine, cardId = legend) {
  game.playerOne.activate(game.id("p1", cardId), 0);
}
export function remaining(game: RiftboundTestEngine) {
  return game.state.players.p1.gearPower?.universal ?? 0;
}
