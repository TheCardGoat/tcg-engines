import { RiftboundTestEngine, might, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const anomaly = "sfd-083-221",
  henge = "sfd-117-221",
  sivir = "sfd-143-221",
  prize = "sfd-075-221",
  unit = "ogn-219-298";
export const runes = testRunes;
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-295-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function activate(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  game.asPlayer(player).activate(game.id(player, cardId), 0);
}
export function strength(game: RiftboundTestEngine, id = game.id("p1", sivir, "board")) {
  return might(game.state, game.state.cards[id]);
}
export function spent(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.players[player].powerSpentThisTurn ?? 0;
}
