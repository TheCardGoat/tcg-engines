import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const smite = "unl-007-219",
  lotus = "unl-013-219",
  hit = "ogn-005-298",
  kill = "ogn-229-298",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  deathknell = "ogn-096-298",
  recall = "unl-175-219",
  hourglass = "ogn-077-298",
  retreat = "ogn-104-298",
  protect = "sfd-194-221",
  spirit = "ogn-145-298";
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
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function start(
  game: RiftboundTestEngine,
  cardId: string,
  target: string,
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets: [[target]] });
}
export function cast(
  game: RiftboundTestEngine,
  cardId: string,
  target: string,
  player: PlayerId = "p1",
) {
  start(game, cardId, target, player);
  settle(game);
}
export function chooseDamage(
  game: RiftboundTestEngine,
  kind: "double" | "nextDamage" | "effectDamage",
) {
  const p = game.state.prompt;
  if (p?.type !== "damageReplacement") throw new Error("Expected damage replacement");
  const option = p.options.find((o) => o.kind === kind);
  if (!option) throw new Error("Missing replacement");
  game.asPlayer(p.player).chooseDamageReplacement(option.id);
  settle(game);
}
export function chooseDeath(
  game: RiftboundTestEngine,
  kind: "banish" | "recall" | "sacrificeSelf",
) {
  const p = game.state.prompt;
  if (p?.type !== "deathReplacement") throw new Error("Expected death replacement");
  const option = p.options.find((o) => o.kind === kind);
  if (!option) throw new Error("Missing replacement");
  game.asPlayer(p.player).chooseDeathReplacement(option.unit, option.id);
  settle(game);
}
export function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
export function damageEvents(game: RiftboundTestEngine, target: string) {
  return game.state.events.filter((e) => e.type === "damage" && e.card === target);
}
