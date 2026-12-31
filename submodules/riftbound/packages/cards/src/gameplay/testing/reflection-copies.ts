import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const mirror = "unl-200-219",
  keeper = "unl-081-219",
  deceiver = "unl-199-219",
  reflection = "unl-t06",
  unit = "ogn-219-298",
  broker = "sfd-155-221",
  kill = "ogn-229-298",
  retreat = "ogn-104-298",
  song = "sfd-059-221",
  discipline = "ogn-058-298";
export const runes = testRunes;
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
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
export function one(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
export function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
export function copy(game: RiftboundTestEngine) {
  return game.id("p1", reflection, "board");
}
export function value(game: RiftboundTestEngine, id = copy(game)) {
  return might(game.state, game.state.cards[id]);
}
export function equip(game: RiftboundTestEngine, target: string) {
  game.energy("p1", 1);
  game.power("p1", runes.calm);
  game.playerOne.activate(game.id("p1", song, "board"), 0, { targets: [[target]] });
  settle(game);
}
