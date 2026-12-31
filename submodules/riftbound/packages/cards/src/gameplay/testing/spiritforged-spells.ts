import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
export const strike = "sfd-107-221",
  grip = "sfd-163-221",
  detonate = "sfd-005-221",
  recall = "sfd-135-221";
export const blade = "sfd-095-221",
  unitId = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298";
export const fields = ["ogn-278-298", "ogn-280-298"];
export const runes = testRunes;
export const resources = () => runeBoard(8);
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  if (game.state.chain.length && game.state.priority !== player) game.pass();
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
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  settle(game);
}
export function equip(game: RiftboundTestEngine, gear: string, unit: string) {
  const cost = getGameplayCard(game.state.cards[gear].cardId).behavior!.activated![0].cost!;
  game.energy("p1", cost.energy);
  game.power("p1", runes[cost.domains[0]], cost.power);
  game.playerOne.activate(gear, 0, { targets: [[unit]] });
  settle(game);
}
export function setup(hand: string[], extra: string[] = []) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand,
        board: [
          ...resources(),
          { cardId: unitId, location: "battlefield:0" },
          { cardId: small },
          { cardId: blade },
          { cardId: "sfd-161-221" },
          ...extra.map((cardId) => ({ cardId })),
        ],
      },
      p2: {
        hand: ["ogn-104-298"],
        board: [...resources(), { cardId: big }, { cardId: blade }, { cardId: "sfd-t03" }],
      },
    },
    fields,
  );
}
export function startStrike(game: RiftboundTestEngine) {
  const unit = game.id("p1", unitId),
    gear = game.id("p1", blade),
    enemy = game.id("p2", big);
  equip(game, gear, unit);
  fund(game, strike);
  game.playerOne.play(game.id("p1", strike), { targets: [[unit], [enemy], [gear]] });
  return { unit, gear, enemy };
}
