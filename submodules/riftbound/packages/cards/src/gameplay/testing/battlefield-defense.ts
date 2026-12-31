import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
export const fields = ["ogn-280-298", "ogn-297-298"];
export const fortified = "ogn-279-298",
  reavers = "ogn-285-298";
export function fight(game: RiftboundTestEngine) {
  for (let i = 0; i < 50; i++) {
    const state = game.state;
    if (state.prompt?.type === "damage")
      game.asPlayer(state.prompt.player).assignDamage(state.prompt.targets);
    else if (state.prompt?.type === "orderTriggers")
      game.asPlayer(state.prompt.player).orderTriggers(state.prompt.ids);
    else if (state.prompt || (!state.showdown && !state.chain.length)) return;
    else game.pass();
  }
  throw new Error("Combat did not finish");
}
export const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
export const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
export function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runeIds[cost.domains[0]], cost.power);
}
export function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
