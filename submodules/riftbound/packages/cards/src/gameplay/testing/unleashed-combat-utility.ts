import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Action } from "../../../../engine/src/index.ts";

export const small = "ogn-044-298",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  kill = "ogn-229-298",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  gear = "sfd-078-221",
  bird = "unl-t02",
  sprite = "unl-t07";
export const id = (n: number) => `unl-${String(n).padStart(3, "0")}-219`;
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    // These scenarios choose base; token-location tests cover the other legal choices.
    else if (s.prompt?.type === "token")
      game.asPlayer(s.prompt.player).chooseLocation(`${s.prompt.player}:base`);
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
export function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  settle(game);
}
export function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}

export function play(
  game: RiftboundTestEngine,
  cardId: string,
  extra: Partial<Extract<Action, { type: "play" }>> = {},
) {
  fund(game, cardId);
  game.act("p1", { type: "play", card: game.id("p1", cardId, "hand"), ...extra });
  settle(game);
}
export function choose(game: RiftboundTestEngine, targets: string[][], payCost = true) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  settle(game);
}
export function conquer(game: RiftboundTestEngine, card: string) {
  game.playerOne.move([card], "battlefield:0");
  game.pass();
  game.pass();
  settle(game);
}
