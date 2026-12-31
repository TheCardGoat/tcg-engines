import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  keyword,
  might,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
export const gunslinger = "sfd-028-221",
  merciless = "sfd-113-221",
  warmonger = "sfd-131-221",
  purifier = "sfd-183-221";
export const unit = "ogn-219-298",
  big = "ogn-088-298",
  small = "ogn-044-298",
  blade = "sfd-095-221",
  dirk = "sfd-009-221";
export const runes = testRunes;
export const resources = () => runeBoard(12);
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
export function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  settle(game);
}
export function equip(
  game: RiftboundTestEngine,
  gear: string,
  target: string,
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(game.state.cards[gear].cardId).behavior!.activated![0].cost!;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).activate(gear, 0, { targets: [[target]] });
  settle(game);
}
export function move(
  game: RiftboundTestEngine,
  id: string,
  location: Location = "battlefield:0",
  player: PlayerId = "p1",
) {
  game.asPlayer(player).move([id], location);
}
export const assault = (game: RiftboundTestEngine, id: string) =>
  keyword(game.state, game.state.cards[id], "assault");
export const strength = (game: RiftboundTestEngine, id: string) =>
  might(game.state, game.state.cards[id]);
export function chooseTarget(game: RiftboundTestEngine, id: string) {
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets([[id]]);
}
export function close(game: RiftboundTestEngine) {
  settle(game);
  for (let i = 0; i < 20 && game.state.showdown; i++) {
    const prompt = game.state.prompt;
    if (prompt?.type === "damage") game.asPlayer(prompt.player).assignDamage(prompt.targets);
    else if (prompt) throw new Error(`Unexpected ${prompt.type}`);
    else game.pass();
    settle(game);
  }
}
