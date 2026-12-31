import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const inferna = "unl-002-219",
  lord = "unl-012-219",
  grim = "unl-021-219",
  dancer = "unl-071-219",
  nidalee = "unl-114-219",
  rengar = "unl-120-219",
  diana = "unl-149-219",
  vi = "unl-176-219",
  poppy = "unl-178-219",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  gear = "sfd-095-221",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298";
export const runes = testRunes;
export const resources = () => runeBoard(10);
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}
export function fund(
  game: RiftboundTestEngine,
  cardId: string,
  player: PlayerId = "p1",
  discount = 0,
) {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy - discount);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function priority(game: RiftboundTestEngine, player: PlayerId) {
  if (game.state.priority !== player) game.pass();
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function cast(game: RiftboundTestEngine, cardId: string, targets: string[][]) {
  fund(game, cardId);
  game.playerOne.play(game.id("p1", cardId, "hand"), { targets });
}
export function responseGame(cardId = inferna, field = "ogn-278-298") {
  const game = setup(
    { hand: [discipline], board: [{ cardId: unit }] },
    { hand: [cardId], board: [{ cardId: small, location: "battlefield:0" }] },
    field,
  );
  cast(game, discipline, [[game.id("p1", unit, "board")]]);
  priority(game, "p2");
  fund(game, cardId, "p2");
  return game;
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
}
/** Play an Ambush unit as a reaction to an opponent's spell. */
export function expectAmbush(cardId: string) {
  const game = responseGame(cardId);
  const id = game.id("p2", cardId, "hand");
  game.playerTwo.play(id, { location: "battlefield:0" });
  expect(game.state.cards[id]).toMatchObject({
    zone: "board",
    location: "battlefield:0",
    ready: false,
  });
}
