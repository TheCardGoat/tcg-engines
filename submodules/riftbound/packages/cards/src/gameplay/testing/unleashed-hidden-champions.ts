import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { Location, PlayerId, PlayerFixture } from "../../../../engine/src/index.ts";

export const evelynn = "unl-141-219",
  pyke = "unl-145-219",
  gold = "unl-t05",
  kill = "ogn-229-298",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  retreat = "ogn-104-298",
  flash = "ogs-011-024";
export const runes = testRunes;
export function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(8);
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
export function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][],
  player: PlayerId = "p1",
  destinations?: Location[],
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets, destinations });
}
export function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][],
  player: PlayerId = "p1",
  destinations?: Location[],
) {
  start(game, id, targets, player, destinations);
  settle(game);
}
export function move(
  game: RiftboundTestEngine,
  id: string,
  destination: Location = "battlefield:0",
) {
  game.playerOne.move([id], destination);
  settle(game);
}
export function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
export function hide(game: RiftboundTestEngine, id: string) {
  const card = game.id("p1", id, "hand");
  game.power("p1", runes.body);
  game.playerOne.hide(card, "battlefield:0");
  return card;
}
export function hiddenPlay(game: RiftboundTestEngine, id: string) {
  const card = hide(game, id);
  end(game);
  end(game);
  game.playerOne.play(card);
  settle(game);
  return card;
}
export function choose(game: RiftboundTestEngine, enemy: string) {
  game.playerOne.chooseTargets([[enemy]], { payCost: true });
}
export function goldCount(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.ids(player, gold, "board").length;
}
