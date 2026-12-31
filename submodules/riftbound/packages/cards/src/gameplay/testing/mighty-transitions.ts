import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const fiora = "sfd-180-221",
  legend = "sfd-205-221",
  strength = "sfd-034-221",
  frigid = "sfd-066-221",
  unit = "ogn-219-298",
  blade = "sfd-095-221";
export const runes = testRunes;
export function setup(
  p1: PlayerFixture,
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-297-298"],
) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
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
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(card).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  settle(game);
}

export function fixture(hand: string[] = [], extra: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return setup({ hand, ...extra, board: [{ cardId: fiora }, ...(extra.board ?? [])] }, p2);
}
export function triggers(game: RiftboundTestEngine) {
  return game.state.events.filter((event) => event.type === "becameMighty");
}
export function payTrigger(game: RiftboundTestEngine, payCost = true, player: PlayerId = "p1") {
  expect(game.state.prompt).toMatchObject({ type: "targets", player });
  game.asPlayer(player).chooseTargets([], { payCost });
}
export function equip(game: RiftboundTestEngine, target: string) {
  game.power("p1", runes.body);
  game.playerOne.activate(game.id("p1", blade), 0, { targets: [[target]] });
  settle(game);
}
