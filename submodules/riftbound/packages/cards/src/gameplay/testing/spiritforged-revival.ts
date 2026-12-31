import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const fizz = "sfd-140-221",
  mixologist = "sfd-165-221",
  rites = "sfd-150-221";
export const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  blade = "sfd-095-221",
  seeker = "ogn-024-298",
  eligible = "ogn-068-298";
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
export function select(game: RiftboundTestEngine, card: string, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(player).chooseTargets([[card]]);
  settle(game);
}
export function killMixologist(game: RiftboundTestEngine) {
  cast(game, "ogn-229-298", [[game.id("p1", mixologist, "board")]]);
}
export function equipRites(game: RiftboundTestEngine, target: string, payments: string[]) {
  game.power("p1", runes.chaos);
  game.playerOne.activate(game.id("p1", rites), 0, { targets: [[target]], costs: [payments] });
  settle(game);
}
export function conquer(game: RiftboundTestEngine, id: string) {
  game.playerOne.move([id], "battlefield:0");
  game.pass();
  game.pass();
}
