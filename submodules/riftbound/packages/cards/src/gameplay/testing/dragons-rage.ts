import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerId, Location } from "../../../../engine/src/index.ts";
export const fields = ["ogn-280-298", "ogn-297-298"];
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
export const rage = "ogn-258-298";
export const firstId = "ogn-219-298",
  secondId = "ogn-049-298";
export function basic() {
  return new RiftboundTestEngine(
    {
      p1: { hand: [rage], board: [...resources(), { cardId: "ogn-044-298" }] },
      p2: {
        hand: ["ogn-104-298", "ogs-011-024", "ogn-058-298", "ogn-064-298"],
        board: [
          ...resources(),
          { cardId: firstId, ready: false },
          { cardId: secondId, location: "battlefield:0" },
        ],
      },
    },
    fields,
  );
}
export function cast(
  game: RiftboundTestEngine,
  first = game.id("p2", firstId, "board"),
  destination: Location = "battlefield:0",
) {
  fund(game, rage);
  game.playerOne.play(game.id("p1", rage, "hand"), {
    targets: [[first]],
    destinations: [destination],
  });
  return first;
}
export function choose(game: RiftboundTestEngine, second = game.id("p2", secondId)) {
  game.playerOne.chooseTargets([[second]]);
  return second;
}
