import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const pairofant = "unl-008-219",
  shadow = "unl-037-219",
  poro = "unl-156-219",
  leblanc = "unl-172-219",
  shard = "unl-174-219",
  yeti = "unl-018-219",
  vi = "unl-187-219",
  grounds = "unl-217-219",
  sprite = "unl-t07",
  bird = "unl-t02",
  gold = "unl-t05",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  kill = "ogn-229-298",
  ruin = "unl-180-219",
  moonlight = "unl-066-219",
  pulse = "ogn-133-298",
  fading = "ogn-180-298",
  smite = "unl-007-219",
  retreat = "ogn-104-298";
export const runes = testRunes;
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}
export function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    // These scenarios choose base; token-location tests cover the other legal choices.
    else if (s.prompt?.type === "token")
      game.asPlayer(s.prompt.player).chooseLocation(`${s.prompt.player}:base`);
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
export function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
  resolve = true,
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  if (resolve) settle(game);
}
export function killInResponse(game: RiftboundTestEngine, target: string) {
  play(game, pulse, [], "p1", false);
  game.pass();
  game.pass();
  expect(game.state.cards[target].damage).toBe(1);
  play(game, moonlight, [[target]]);
  expect(game.state.cards[target].zone).toBe("trash");
}
export function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
export function draws(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.events
    .filter((e) => e.type === "draw" && e.player === player)
    .reduce((n, e) => n + (e.amount ?? 0), 0);
}
export function combat(game: RiftboundTestEngine, cards: string[]) {
  game.playerOne.move(cards, "battlefield:0");
  for (let i = 0; i < 60; i++) {
    const s = game.state;
    if (s.prompt?.type === "damage") game.asPlayer(s.prompt.player).assignDamage(s.prompt.targets);
    else if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt?.type === "token")
      game.asPlayer(s.prompt.player).chooseLocation(`${s.prompt.player}:base`);
    else if (s.prompt || (!s.showdown && !s.chain.length)) return;
    else game.pass();
  }
  throw new Error("Unfinished combat");
}
