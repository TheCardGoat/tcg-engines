import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/test-engine.ts";
export const odds = "sfd-001-221",
  bush = "sfd-004-221",
  storm = "sfd-017-221",
  divide = "sfd-043-221",
  money = "sfd-162-221",
  rally = "sfd-166-221";
export const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  gold = "sfd-t03";
export const runes = testRunes;
export const resources = () => runeBoard(8);
export function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-280-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
export function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, cardId, targets, player);
  settle(game);
}
export function nextTurn(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
export function combat(hand: string[]) {
  const game = setup(
    { hand, board: [{ cardId: big }] },
    {
      hand: ["ogn-104-298"],
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: small, location: "battlefield:0" },
      ],
    },
  );
  const attacker = game.id("p1", big);
  game.playerOne.move([attacker], "battlefield:0");
  settle(game);
  return { game, attacker };
}
