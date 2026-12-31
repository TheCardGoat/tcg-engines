import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
export const spring = "unl-215-219",
  academy = "unl-216-219",
  vaults = "unl-219-219",
  unit = "ogn-219-298",
  keeper = "ogn-044-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298",
  cub = "ogn-135-298",
  rengar = "unl-120-219";
export const runes = testRunes;
export function setup(field: string, p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(16);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(
  game: RiftboundTestEngine,
  cardId: string,
  player: PlayerId = "p1",
  extra = 0,
) {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy + extra);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function play(
  game: RiftboundTestEngine,
  cardId: string,
  location: Location = "p1:base",
  player: PlayerId = "p1",
  extra = 0,
) {
  fund(game, cardId, player, extra);
  const target = game.id(player, cardId, "hand");
  game.asPlayer(player).play(target, { location });
  settle(game);
  return target;
}
export function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  settle(game);
}
export function choose(game: RiftboundTestEngine, targets: string[][] = [], payCost = true) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  settle(game);
}
export function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
export function hold(game: RiftboundTestEngine) {
  end(game);
  end(game);
}
