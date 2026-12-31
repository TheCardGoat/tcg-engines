import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  might,
  keyword,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const allay = "unl-041-219",
  friendship = "unl-046-219",
  lillia = "unl-058-219",
  pixie = "unl-076-219",
  shepherd = "unl-077-219",
  initiate = "unl-097-219",
  dragon = "unl-104-219",
  pigeons = "unl-154-219",
  unit = "ogn-219-298",
  sprite = "unl-t07",
  reflection = "unl-t06",
  burst = "unl-069-219",
  mirror = "unl-200-219",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  bird = "unl-t02",
  cat = "ogn-135-298",
  dog = "ogn-165-298",
  poro = "ogn-013-298";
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
export function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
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
  start(game, cardId, targets, player);
  settle(game);
}
export function one(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
export function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
export function choose(game: RiftboundTestEngine, targets: string[][] = [], payCost = true) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  settle(game);
}

export function strength(game: RiftboundTestEngine, id: string) {
  return might(game.state, game.state.cards[id]);
}
export function key(game: RiftboundTestEngine, id: string, name: "tank" | "deflect") {
  return keyword(game.state, game.state.cards[id], name);
}
export function draws(game: RiftboundTestEngine) {
  return game.state.events.filter((e) => e.type === "draw" && e.player === "p1").length;
}
