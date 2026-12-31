import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const wolf = "unl-166-219",
  vilemaw = "unl-060-219",
  khazix = "unl-143-219",
  bird = "unl-t02",
  poro = "ogn-013-298",
  cat = "ogn-135-298",
  dog = "ogn-159-298",
  small = "ogn-044-298",
  unit = "ogn-219-298",
  hourglass = "ogn-077-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298",
  inferna = "unl-002-219";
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
export function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function priority(game: RiftboundTestEngine, player: PlayerId) {
  if (game.state.priority !== player) game.pass();
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fight(game: RiftboundTestEngine) {
  settle(game);
  for (let i = 0; i < 30 && game.state.showdown; i++) {
    const prompt = game.state.prompt;
    if (prompt?.type === "damage") game.asPlayer(prompt.player).assignDamage(prompt.targets);
    else if (prompt) throw new Error(`Unexpected ${prompt.type}`);
    else game.pass();
    settle(game);
  }
  expect(game.state.showdown).toBeUndefined();
}
export function attack(game: RiftboundTestEngine, ids: string[]) {
  game.playerOne.move(ids, "battlefield:0");
}
export function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][],
  player: PlayerId = "p1",
) {
  priority(game, player);
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
