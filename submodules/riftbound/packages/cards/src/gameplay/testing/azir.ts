import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
export const emperor = "sfd-197-221",
  azir = "sfd-177-221",
  soldier = "token:sand-soldier",
  mech = "token:mech";
export const fields = ["ogn-278-298", "ogn-280-298"];
export const runes = testRunes;
export const resources = () => runeBoard(8);
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.chain.length && game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  settle(game);
}
export function summon(game: RiftboundTestEngine, legend = emperor) {
  game.energy("p1", 1);
  game.playerOne.activate(game.id("p1", legend), 0);
  settle(game);
}
export function battle() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogs-011-024", "ogn-104-298"],
        board: [
          ...resources(),
          { cardId: azir },
          { cardId: soldier, ready: false },
          { cardId: mech, location: "battlefield:1" },
          { cardId: "ogn-271-298", ready: false },
          { cardId: "sfd-t03" },
          { cardId: "ogn-219-298" },
        ],
      },
      p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }, { cardId: soldier }] },
    },
    fields,
  );
}
export function attack(game: RiftboundTestEngine) {
  game.playerOne.move([game.id("p1", azir)], "battlefield:0");
  expect(game.state.prompt?.type).toBe("targets");
}
