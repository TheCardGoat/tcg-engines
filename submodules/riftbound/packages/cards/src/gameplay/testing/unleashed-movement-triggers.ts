import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { Location, PlayerId, PlayerFixture } from "../../../../engine/src/index.ts";

export const challenger = "unl-105-219",
  vex = "unl-055-219",
  cone = "unl-133-219",
  prison = "ogn-050-298",
  charm = "ogn-043-298",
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
export function strength(game: RiftboundTestEngine, id: string) {
  return might(game.state, game.state.cards[id]);
}

export function choose(
  game: RiftboundTestEngine,
  targets: string[][] = [],
  destinations?: Location[],
) {
  game.playerOne.chooseTargets(targets, { payCost: true, destinations });
}
