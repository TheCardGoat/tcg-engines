import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  activatedAbilities,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
export const fluft = "sfd-208-221",
  ornn = "sfd-213-221",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  blade = "sfd-095-221",
  legend = "ogn-247-298";
export const runes = testRunes;
export const resources = () => runeBoard(12);
export function setup(
  field: string,
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  second = "ogn-278-298",
) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, second],
  );
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function nextTurn(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}
export function conquer(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  game.asPlayer(player).move([id], "battlefield:0");
  game.pass();
  game.pass();
  settle(game);
}
export function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  settle(game);
}
export function grants(game: RiftboundTestEngine, player: PlayerId = "p1") {
  const id = game.id(player, legend, "legend");
  return activatedAbilities(game.state, game.state.cards[id]).filter((option) =>
    String(option.id).startsWith("battlefield:"),
  );
}
export function forgeAction(
  game: RiftboundTestEngine,
  gear = game.id("p1", blade),
  host = game.id("p1", unit, "board"),
) {
  const ability = grants(game)[0]?.id;
  if (ability === undefined) throw new Error("Missing Forge grant");
  return {
    type: "activate" as const,
    card: game.id("p1", legend, "legend"),
    ability,
    targets: [[gear], [host]],
  };
}
