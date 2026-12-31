import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const bard = "sfd-079-221",
  punk = "sfd-160-221",
  gold = "sfd-t03",
  legend = "ogn-247-298",
  gear = "sfd-095-221",
  unit = "ogn-219-298";
export const runes = testRunes;
export function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function play(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(card).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  settle(game);
}

export function paidPlay(game: RiftboundTestEngine, card: string, payment?: string) {
  const cost = getGameplayCard(card).cost;
  game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
  game.playerOne.play(game.id("p1", card, "hand"), { costs: payment ? [[payment]] : [] });
  settle(game);
}
export function target(
  game: RiftboundTestEngine,
  ids: string[],
  destination?: "battlefield:0" | "battlefield:1",
) {
  expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
  game.act("p1", {
    type: "chooseTargets",
    targets: [ids],
    ...(destination ? { destinations: [destination] } : {}),
  });
}
