import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { Action, PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";

export const neophyte = "unl-004-219",
  revna = "unl-005-219",
  jhin = "unl-089-219",
  library = "unl-211-219",
  consult = "ogn-083-298",
  dramatics = "unl-061-219",
  apprentice = "ogn-084-298",
  unit = "ogn-219-298",
  lux = "ogs-014-024",
  windWall = "ogn-064-298",
  reversal = "ogn-080-298";
export const runes = testRunes;
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () => runeBoard(10);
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
export function fund(
  game: RiftboundTestEngine,
  cardId: string,
  player: PlayerId = "p1",
  energy = getGameplayCard(cardId).cost.energy,
) {
  if (game.state.priority !== player) game.pass();
  game.energy(player, energy);
  const cost = getGameplayCard(cardId).cost;
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
export function cast(
  game: RiftboundTestEngine,
  cardId = consult,
  extra: Partial<Extract<Action, { type: "play" }>> = {},
  player: PlayerId = "p1",
) {
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), ...extra });
}
export function history(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.players[player].maximumSpellEnergySpentThisTurn ?? 0;
}
export const prepared = (game: RiftboundTestEngine, player: PlayerId = "p1") =>
  might(game.state, game.state.cards[game.id(player, neophyte)]);
export const baseMight = getGameplayCard(neophyte).might!;
