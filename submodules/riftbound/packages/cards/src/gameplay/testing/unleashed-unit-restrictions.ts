import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const vi = "unl-030-219",
  monch = "unl-035-219",
  alpha = "unl-057-219",
  weaver = "unl-064-219",
  machete = "unl-096-219",
  combatant = "unl-099-219",
  sentry = "unl-111-219",
  charge = "unl-155-219",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298",
  kill = "ogn-229-298",
  prison = "ogn-050-298",
  touch = "sfd-066-221",
  flash = "ogs-011-024";
export const runes = testRunes;
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () => runeBoard(12);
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
export function choose(game: RiftboundTestEngine, targets: string[][] = [], payCost = true) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  settle(game);
}

export function strength(game: RiftboundTestEngine, id: string) {
  return might(game.state, game.state.cards[id]);
}
export function equip(game: RiftboundTestEngine, gear: string, host: string) {
  game.power("p1", runes.body, 1);
  game.playerOne.activate(gear, 0, { targets: [[host]] });
  settle(game);
}
