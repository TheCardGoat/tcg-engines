import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";

export const gauntlets = "unl-188-219",
  bloom = "unl-189-219",
  sprite = "unl-t07",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  retreat = "ogn-104-298";
export const runes = testRunes;
export function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(8);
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
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  settle(game);
}
export function equip(game: RiftboundTestEngine, gear: string, host: string, energy = 0) {
  game.energy("p1", energy);
  game.power("p1", runes.calm);
  game.playerOne.activate(gear, 0, { targets: [[host]] });
  settle(game);
}
export function combat(game: RiftboundTestEngine, cards: string[]) {
  game.playerOne.move(cards, "battlefield:0");
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "damage") game.asPlayer(s.prompt.player).assignDamage(s.prompt.targets);
    else if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt || (!s.showdown && !s.chain.length)) return;
    else game.pass();
  }
  throw new Error("Unsettled combat");
}
