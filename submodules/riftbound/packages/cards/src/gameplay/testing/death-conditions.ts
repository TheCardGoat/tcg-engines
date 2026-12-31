import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const poro = "sfd-036-221",
  hero = "sfd-167-221",
  unit = "ogn-219-298",
  kill = "ogn-229-298",
  sword = "sfd-161-221",
  discipline = "ogn-058-298",
  singularity = "ogn-105-298";
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-280-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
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
  play(game, cardId, targets, player);
  settle(game);
}
export function draws(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.events
    .filter((e) => e.type === "draw" && e.player === player)
    .reduce((n, e) => n + (e.amount ?? 0), 0);
}
export function equip(game: RiftboundTestEngine, target: string) {
  game.power("p1", runes.order);
  game.playerOne.activate(game.id("p1", sword), 0, { targets: [[target]] });
  settle(game);
}
export function dieInCombat(game: RiftboundTestEngine, attacker: string, defender: string) {
  game.playerOne.move([attacker], "battlefield:0");
  game.pass();
  game.pass();
  game.playerOne.assignDamage([defender]);
  game.playerTwo.assignDamage([attacker]);
  settle(game);
}
