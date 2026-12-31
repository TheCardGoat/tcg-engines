import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const yi = "unl-059-219",
  concentrate = "unl-091-219",
  master = "unl-191-219",
  fruit = "unl-049-219",
  fish = "unl-108-219",
  diplomat = "unl-092-219",
  crowd = "unl-102-219",
  keeper = "unl-203-219",
  nilah = "unl-115-219",
  body = "ogn-126-298",
  calm = "ogn-042-298",
  order = "ogn-214-298",
  unit = "ogn-219-298",
  discipline = "ogn-058-298",
  kill = "ogn-229-298",
  flash = "ogs-011-024",
  svell = "sfd-059-221";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, energy = 18) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Array.from({ length: 18 }, () => ({ cardId: body })),
          ...Array.from({ length: 3 }, () => ({ cardId: calm })),
          ...Array.from({ length: 3 }, () => ({ cardId: order })),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  game.energy("p1", energy);
  game.power("p1", calm, 3);
  game.power("p1", order, 3);
  return game;
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function play(game: RiftboundTestEngine, cardId: string) {
  game.playerOne.play(game.id("p1", cardId, "hand"));
  settle(game);
}
export function spend(game: RiftboundTestEngine, cardId = crowd) {
  game.playerOne.activate(game.id("p1", cardId), 0);
  settle(game);
}
