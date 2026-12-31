import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const investigator = "unl-135-219",
  gardens = "unl-213-219",
  grim = "unl-095-219",
  poppy = "unl-116-219",
  horror = "unl-117-219",
  tusk = "unl-126-219",
  bloom = "unl-136-219",
  voidreaver = "unl-201-219",
  small = "ogn-044-298",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  takeover = "sfd-202-221";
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
export function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  priority(game, player);
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  settle(game);
}
export function fight(game: RiftboundTestEngine) {
  settle(game);
  for (let i = 0; i < 40 && game.state.showdown; i++) {
    const p = game.state.prompt;
    if (p?.type === "damage") game.asPlayer(p.player).assignDamage(p.targets);
    else if (p) throw new Error(`Unexpected ${p.type}`);
    else game.pass();
    settle(game);
  }
  expect(game.state.showdown).toBeUndefined();
}
export function attack(game: RiftboundTestEngine, cards: string[], player: PlayerId = "p1") {
  game.asPlayer(player).move(cards, "battlefield:0");
  settle(game);
}
