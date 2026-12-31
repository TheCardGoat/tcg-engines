import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const smith = "sfd-041-221",
  ornn = "sfd-058-221",
  reksai = "sfd-170-221",
  burrower = "sfd-187-221";
export const unit = "ogn-219-298",
  gear = "sfd-095-221",
  otherGear = "sfd-161-221",
  big = "ogn-088-298";
export const runes = testRunes;
export const resources = () => runeBoard(8);
export function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function cast(game: RiftboundTestEngine, id: string, targets: string[][] = []) {
  fund(game, id);
  game.playerOne.play(game.id("p1", id, "hand"), { targets });
  settle(game);
}
export function choose(game: RiftboundTestEngine, cards: string[], player: PlayerId = "p1") {
  game.asPlayer(player).chooseCards(cards);
  settle(game);
}
export const events = (game: RiftboundTestEngine, type: string) =>
  game.state.events.filter((e) => e.type === type);
export function move(game: RiftboundTestEngine, card: string) {
  game.playerOne.move([card], "battlefield:0");
}
export function accept(game: RiftboundTestEngine, payCost = true, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(player).chooseTargets([], { payCost });
  settle(game);
}
export function attack(deck: string[], extras: PlayerFixture = {}) {
  const game = setup(
    { deck, board: [{ cardId: reksai }], ...extras },
    { board: [{ cardId: big, location: "battlefield:0" }] },
  );
  move(game, game.id("p1", reksai, "board"));
  return game;
}
