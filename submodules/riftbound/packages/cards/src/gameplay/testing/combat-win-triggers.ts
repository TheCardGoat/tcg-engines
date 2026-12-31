import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
export const audacious = "sfd-148-221",
  vanquisher = "sfd-020-221",
  enforcer = "sfd-123-221",
  legend = "sfd-185-221";
export const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  gold = "sfd-t03";
export const runes = testRunes;
export const resources = () => runeBoard(10);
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
  targets: string[][],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  settle(game);
}
export function start(
  game: RiftboundTestEngine,
  cards: string[],
  location: Location = "battlefield:0",
  player: PlayerId = "p1",
) {
  game.asPlayer(player).move(cards, location);
  settle(game);
}
export function fight(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
  for (let i = 0; i < 2; i++) {
    const prompt = game.state.prompt;
    if (prompt?.type === "damage") game.asPlayer(prompt.player).assignDamage(prompt.targets);
  }
}
export const results = (game: RiftboundTestEngine) =>
  game.state.events.filter((e) => e.type === "combatResult");
export const tokens = (game: RiftboundTestEngine) =>
  Object.values(game.state.cards).filter((c) => c.cardId === gold && c.zone === "board");
