import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const small = "ogn-044-298",
  gust = "ogn-169-298",
  retreat = "ogn-104-298";
export const runes = testRunes;
export const resources = () => runeBoard(8);
export function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        runeDeck: Array(8).fill(runes.calm),
        ...p1,
        board: [...resources(), ...(p1.board ?? [])],
      },
      p2: {
        runeDeck: Array(8).fill(runes.calm),
        ...p2,
        board: [...resources(), ...(p2.board ?? [])],
      },
    },
    ["unl-214-219", "ogn-297-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt || (!s.chain.length && !s.showdown)) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
export function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
export function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, id, targets, player);
  settle(game);
}

export function pay(game: RiftboundTestEngine, player: PlayerId = "p1") {
  expect(game.state.prompt).toMatchObject({ type: "targets", player });
  game.energy(player, 1);
  game.asPlayer(player).chooseTargets([], { payCost: true });
  settle(game);
}
export function remaining(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.players[player].runeDeck.length;
}
export function fixture(p1: PlayerFixture = {}) {
  return setup({
    ...p1,
    board: [{ cardId: small, location: "battlefield:0" }, ...(p1.board ?? [])],
  });
}
