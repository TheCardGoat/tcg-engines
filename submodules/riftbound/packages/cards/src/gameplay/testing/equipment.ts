import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
export const fields = ["ogn-280-298", "ogn-297-298"];
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.resolveChain();
}
export function equip(game: RiftboundTestEngine, gear: string, unit: string, costs?: string[][]) {
  const card = getGameplayCard(game.state.cards[gear].cardId);
  game.power("p1", runes[card.behavior!.activated![0].cost!.domains[0]]);
  game.playerOne.activate(gear, 0, { targets: [[unit]], costs });
  game.resolveChain();
}
export function strength(game: RiftboundTestEngine, unit: string) {
  return might(game.state, game.state.cards[unit]);
}
export function basic(extraHand: string[] = [], location: "p1:base" | "battlefield:0" = "p1:base") {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: extraHand,
        board: [...resources(), { cardId: "sfd-095-221" }, { cardId: "ogn-219-298", location }],
      },
    },
    fields,
  );
  return { game, gear: game.id("p1", "sfd-095-221"), unit: game.id("p1", "ogn-219-298", "board") };
}
