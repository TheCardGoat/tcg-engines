import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const diplomat = "unl-092-219",
  herald = "unl-034-219",
  gromp = "unl-100-219",
  soldier = "unl-151-219",
  scorch = "unl-016-219",
  moss = "unl-047-219",
  gust = "unl-075-219",
  gem = "unl-094-219",
  yi = "unl-113-219",
  visionary = "unl-098-219",
  apprentice = "unl-040-219",
  experience = "unl-031-219",
  crowd = "unl-102-219",
  protector = "unl-162-219",
  keeper = "unl-203-219",
  rose = "unl-109-219",
  heirloom = "unl-158-219",
  kha = "unl-119-219",
  root = "unl-127-219",
  nilah = "unl-115-219",
  snapjaws = "unl-129-219",
  sergeant = "unl-157-219",
  body = "ogn-126-298",
  order = "ogn-214-298",
  calm = "ogn-042-298",
  fury = "ogn-007-298",
  unit = "ogn-219-298",
  kill = "ogn-229-298",
  retreat = "ogn-104-298",
  svell = "sfd-059-221";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Array.from({ length: 12 }, () => ({ cardId: body })),
          ...[order, order, calm, fury].map((cardId) => ({ cardId })),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  game.energy("p1", 12);
  game.power("p1", body, 2);
  game.power("p1", order, 2);
  game.power("p1", calm);
  game.power("p1", fury);
  return game;
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function play(game: RiftboundTestEngine, cardId: string) {
  game.playerOne.play(game.id("p1", cardId, "hand"));
  settle(game);
}
export function conquer(game: RiftboundTestEngine, cardId: string) {
  game.playerOne.move([game.id("p1", cardId)], "battlefield:0");
  game.pass();
  game.pass();
  settle(game);
}
export function nextTurn(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
export function spend(game: RiftboundTestEngine, cardId = crowd) {
  game.playerOne.activate(game.id("p1", cardId), 0);
  settle(game);
}
