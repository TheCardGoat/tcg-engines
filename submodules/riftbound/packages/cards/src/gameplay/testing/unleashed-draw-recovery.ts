import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Action } from "../../../../engine/src/index.ts";
export const harpoon = "unl-014-219",
  conquest = "unl-015-219",
  disposal = "unl-103-219",
  stalker = "unl-123-219",
  boon = "unl-125-219",
  shadow = "unl-165-219",
  hound = "unl-167-219",
  sacrifice = "unl-173-219",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  sprite = "unl-t07",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  hourglass = "ogn-077-298",
  wall = "ogn-064-298";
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

export function play(
  game: RiftboundTestEngine,
  cardId: string,
  options: Partial<Extract<Action, { type: "play" }>> = {},
) {
  const cost = getGameplayCard(cardId).cost;
  game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
  game.act("p1", { type: "play", card: game.id("p1", cardId, "hand"), ...options });
  settle(game);
}
export function draws(game: RiftboundTestEngine) {
  return game.state.events.filter((e) => e.type === "draw" && e.player === "p1").length;
}
export function discard(game: RiftboundTestEngine, id: string) {
  expect(game.state.prompt).toMatchObject({
    type: "cards",
    reason: "discard",
    player: "p1",
    min: 1,
    max: 1,
  });
  game.playerOne.chooseCards([id]);
  settle(game);
}
